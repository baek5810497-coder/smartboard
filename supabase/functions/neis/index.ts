// 나이스(NEIS) 교육정보 개방 포털 중계 함수
// - 인증키는 Supabase 비밀값 NEIS_KEY 에만 보관 (브라우저에 노출되지 않음)
// - 사용 예
//   ?type=school&name=루원중학교
//   ?type=meal&office=E10&school=7xxxxxx&from=20261201&to=20261207
//   ?type=timetable&office=E10&school=7xxxxxx&kind=중학교&grade=1&class=1&from=20261130&to=20261204
//   ?type=schedule&office=E10&school=7xxxxxx&from=20261201&to=20261231
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const BASE = "https://open.neis.go.kr/hub";
const KEY = Deno.env.get("NEIS_KEY") ?? "";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const TIMETABLE_SVC: Record<string, string> = { 초등학교: "elsTimetable", 중학교: "misTimetable", 고등학교: "hisTimetable" };

async function neis(svc: string, params: Record<string, string>) {
  const qs = new URLSearchParams({ Type: "json", pIndex: "1", pSize: "1000", ...params });
  if (KEY) qs.set("KEY", KEY);
  const res = await fetch(`${BASE}/${svc}?${qs}`);
  const json = await res.json();
  if (json.RESULT) {                       // 오류 또는 데이터 없음
    if (json.RESULT.CODE === "INFO-200") return [];
    throw new Error(`${json.RESULT.CODE} ${json.RESULT.MESSAGE}`);
  }
  return json[svc]?.[1]?.row ?? [];
}

// 학년도·학기: 3~7월 1학기, 8~12월 2학기, 1~2월은 전년도 2학기
function termOf(ymd: string) {
  const y = +ymd.slice(0, 4), m = +ymd.slice(4, 6);
  return m < 3 ? { AY: String(y - 1), SEM: "2" } : { AY: String(y), SEM: m < 8 ? "1" : "2" };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const q = new URL(req.url).searchParams;
  const type = q.get("type");
  const school = { ATPT_OFCDC_SC_CODE: q.get("office") ?? "", SD_SCHUL_CODE: q.get("school") ?? "" };
  const from = q.get("from") ?? "", to = q.get("to") ?? from;

  try {
    let data: unknown;

    if (type === "school") {
      const rows = await neis("schoolInfo", { SCHUL_NM: q.get("name") ?? "" });
      data = rows.map((r: any) => ({
        name: r.SCHUL_NM, kind: r.SCHUL_KND_SC_NM, office: r.ATPT_OFCDC_SC_CODE, officeName: r.ATPT_OFCDC_SC_NM,
        code: r.SD_SCHUL_CODE, address: r.ORG_RDNMA,
      }));

    } else if (type === "meal") {
      const rows = await neis("mealServiceDietInfo", { ...school, MLSV_FROM_YMD: from, MLSV_TO_YMD: to });
      data = rows.map((r: any) => ({
        date: r.MLSV_YMD, meal: r.MMEAL_SC_NM, kcal: r.CAL_INFO,
        menus: String(r.DDISH_NM).split(/<br\s*\/?>/).map((m) => ({
          name: m.replace(/\s*\([\d.\s]+\)\s*/g, "").trim(),
          allergy: (m.match(/\(([\d.\s]+)\)/)?.[1] ?? "").split(".").map((s) => s.trim()).filter(Boolean),
        })).filter((m) => m.name),
      }));

    } else if (type === "timetable") {
      const svc = TIMETABLE_SVC[q.get("kind") ?? "중학교"] ?? "misTimetable";
      const rows = await neis(svc, {
        ...school, ...termOf(from), GRADE: q.get("grade") ?? "", CLASS_NM: q.get("class") ?? "",
        TI_FROM_YMD: from, TI_TO_YMD: to,
      });
      data = rows.map((r: any) => ({ date: r.ALL_TI_YMD, period: +r.PERIO, subject: String(r.ITRT_CNTNT ?? "").replace(/^-/, "").trim() }));

    } else if (type === "schedule") {
      const rows = await neis("SchoolSchedule", { ...school, AA_FROM_YMD: from, AA_TO_YMD: to });
      data = rows.map((r: any) => ({ date: r.AA_YMD, name: r.EVENT_NM, holiday: r.SBTR_DD_SC_NM === "휴업일" }));

    } else {
      return Response.json({ error: "type은 school, meal, timetable, schedule 중 하나" }, { status: 400, headers: CORS });
    }

    return Response.json({ ok: true, keyed: !!KEY, data }, { headers: { ...CORS, "Cache-Control": "public, max-age=600" } });
  } catch (e) {
    return Response.json({ ok: false, error: String((e as Error).message ?? e) }, { status: 502, headers: CORS });
  }
});
