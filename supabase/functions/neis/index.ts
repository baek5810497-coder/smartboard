// 나이스(NEIS) + 날씨 중계 함수
// - 나이스 인증키는 Supabase 비밀값 NEIS_KEY 에만 보관 (브라우저에 노출되지 않음)
// - 날씨: 비밀값 KMA_KEY(공공데이터포털 '기상청_단기예보 조회서비스' 인증키)가 있으면 기상청 단기예보,
//         없거나 실패하면 Open-Meteo 예보 (키 불필요)
//         미세먼지: Open-Meteo 대기질(CAMS) 예측값
// - 사용 예
//   ?type=school&name=루원중학교
//   ?type=meal&office=E10&school=7361329&from=20261201&to=20261207
//   ?type=timetable&office=E10&school=7361329&kind=중학교&grade=1&class=1&from=20261130&to=20261204
//   ?type=schedule&office=E10&school=7361329&from=20261201&to=20261231
//   ?type=weather&lat=37.488&lon=126.676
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

const GRADE_FLAGS = ["ONE", "TW", "THREE", "FR", "FIV", "SIX"];

/* ---------- 기상청 단기예보 (공공데이터포털) ---------- */
const KMA_KEY = Deno.env.get("KMA_KEY") ?? "";
const p2 = (n: number) => String(n).padStart(2, "0");

// 위경도 → 기상청 격자(nx, ny)  (기상청 제공 LCC 변환식)
function toGrid(lat: number, lon: number) {
  const RE = 6371.00877, GRID = 5.0, SLAT1 = 30.0, SLAT2 = 60.0, OLON = 126.0, OLAT = 38.0, XO = 43, YO = 136;
  const D = Math.PI / 180, re = RE / GRID, s1 = SLAT1 * D, s2 = SLAT2 * D, olon = OLON * D, olat = OLAT * D;
  let sn = Math.tan(Math.PI * 0.25 + s2 * 0.5) / Math.tan(Math.PI * 0.25 + s1 * 0.5);
  sn = Math.log(Math.cos(s1) / Math.cos(s2)) / Math.log(sn);
  let sf = Math.tan(Math.PI * 0.25 + s1 * 0.5); sf = Math.pow(sf, sn) * Math.cos(s1) / sn;
  let ro = Math.tan(Math.PI * 0.25 + olat * 0.5); ro = re * sf / Math.pow(ro, sn);
  let ra = Math.tan(Math.PI * 0.25 + lat * D * 0.5); ra = re * sf / Math.pow(ra, sn);
  let th = lon * D - olon; if (th > Math.PI) th -= 2 * Math.PI; if (th < -Math.PI) th += 2 * Math.PI; th *= sn;
  return { nx: Math.floor(ra * Math.sin(th) + XO + 0.5), ny: Math.floor(ro - ra * Math.cos(th) + YO + 0.5) };
}
// 하늘상태(SKY)·강수형태(PTY) → WMO 날씨코드 (화면 아이콘 공용)
function kmaCode(sky: number, pty: number) {
  if (pty === 1 || pty === 5) return 61;      // 비, 빗방울
  if (pty === 2 || pty === 6) return 67;      // 비/눈
  if (pty === 3 || pty === 7) return 71;      // 눈
  if (pty === 4) return 80;                   // 소나기
  return sky === 1 ? 0 : sky === 3 ? 2 : 3;   // 맑음 / 구름많음 / 흐림
}
async function kmaWeather(lat: string, lon: string) {
  const { nx, ny } = toGrid(+lat, +lon);
  const kst = new Date(Date.now() + 9 * 3600e3);                       // UTC getter = 한국시각
  const ymdOf = (d: Date) => `${d.getUTCFullYear()}${p2(d.getUTCMonth() + 1)}${p2(d.getUTCDate())}`;
  const n = new Date(kst.getTime() - (kst.getUTCMinutes() < 45 ? 3600e3 : 0));     // 초단기실황: 매시 40분 이후 제공
  const v = new Date(kst.getTime() - 15 * 60e3);                                  // 단기예보: 02·05·…·23시 +10분
  let bh = [23, 20, 17, 14, 11, 8, 5, 2].find((x) => x <= v.getUTCHours());
  const vd = bh === undefined ? new Date(v.getTime() - 86400e3) : v; bh ??= 23;
  const key = KMA_KEY.includes("%") ? KMA_KEY : encodeURIComponent(KMA_KEY);
  const url = (op: string, d: string, t: string, rows: number) =>
    `https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/${op}?serviceKey=${key}&dataType=JSON&numOfRows=${rows}&pageNo=1&base_date=${d}&base_time=${t}&nx=${nx}&ny=${ny}`;
  const items = async (u: string) => {
    const j = await (await fetch(u)).json();
    if (j?.response?.header?.resultCode !== "00") throw new Error("기상청 " + (j?.response?.header?.resultMsg ?? "오류"));
    return j.response.body.items.item as any[];
  };
  const [nc, vf] = await Promise.all([
    items(url("getUltraSrtNcst", ymdOf(n), `${p2(n.getUTCHours())}00`, 20)),
    items(url("getVilageFcst", ymdOf(vd), `${p2(bh)}00`, 1000)),
  ]);
  const ncv = (c: string) => Number(nc.find((i) => i.category === c)?.obsrValue);
  // 예보를 시각별로 묶기
  const slots: Record<string, Record<string, string>> = {};
  for (const i of vf) (slots[i.fcstDate + i.fcstTime] ??= {})[i.category] = i.fcstValue;
  const keys = Object.keys(slots).sort();
  const today = ymdOf(kst), nowKey = today + `${p2(kst.getUTCHours())}00`;
  const nextKeys = keys.filter((k) => k > nowKey);
  const near = slots[keys.find((k) => k >= nowKey) ?? keys[0]] ?? {};
  const todayTemps = keys.filter((k) => k.startsWith(today)).map((k) => Number(slots[k].TMP)).filter((x) => !isNaN(x));
  const tmx = keys.filter((k) => k.startsWith(today)).map((k) => slots[k].TMX).find(Boolean);
  const tmn = keys.filter((k) => k.startsWith(today)).map((k) => slots[k].TMN).find(Boolean);
  const pops = keys.filter((k) => k.startsWith(today) && k >= nowKey).map((k) => Number(slots[k].POP)).filter((x) => !isNaN(x));
  return {
    source: "기상청 단기예보",
    now: { temp: ncv("T1H"), code: kmaCode(Number(near.SKY), ncv("PTY")), isDay: kst.getUTCHours() >= 7 && kst.getUTCHours() < 18 ? 1 : 0 },
    today: {
      max: tmx ? Number(tmx) : todayTemps.length ? Math.max(...todayTemps) : null,
      min: tmn ? Number(tmn) : todayTemps.length ? Math.min(...todayTemps) : null,
      pop: pops.length ? Math.max(...pops) : null,
    },
    hourly: nextKeys.filter((_, i) => i % 2 === 0).slice(0, 6).map((k) => ({
      time: `${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6, 8)}T${k.slice(8, 10)}:00`,
      temp: Number(slots[k].TMP), code: kmaCode(Number(slots[k].SKY), Number(slots[k].PTY)), pop: Number(slots[k].POP),
    })),
  };
}

async function airQuality(lat: string, lon: string) {
  const j = await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&timezone=Asia%2FSeoul&current=pm10,pm2_5`)
    .then((r) => r.ok ? r.json() : null).catch(() => null);
  return { pm10: j?.current?.pm10 ?? null, pm25: j?.current?.pm2_5 ?? null };
}

async function weather(lat: string, lon: string) {
  if (KMA_KEY) {
    try {
      const [w, air] = await Promise.all([kmaWeather(lat, lon), airQuality(lat, lon)]);
      return { ...w, air };
    } catch (e) { console.warn("기상청 실패 → Open-Meteo", e); }
  }
  return openMeteo(lat, lon);
}

async function openMeteo(lat: string, lon: string) {
  const common = `latitude=${lat}&longitude=${lon}&timezone=Asia%2FSeoul&forecast_days=2` +
    `&current=temperature_2m,weather_code,is_day` +
    `&hourly=temperature_2m,weather_code,precipitation_probability` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max`;
  const get = (u: string) => fetch(u).then((r) => r.ok ? r.json() : null).catch(() => null);
  const [best, air] = await Promise.all([get(`https://api.open-meteo.com/v1/forecast?${common}`), airQuality(lat, lon)]);
  if (!best) throw new Error("날씨 정보를 받지 못함");
  const pick = (path: (j: any) => any) => path(best);
  const src = "Open-Meteo";

  const times: string[] = best.hourly.time;
  const nowIdx = Math.max(0, times.findIndex((t) => t >= (best.current.time as string).slice(0, 13)));
  const hourly = [];
  for (let i = nowIdx + 1; i < times.length && hourly.length < 6; i += 2) {
    hourly.push({
      time: times[i],
      temp: pick((j) => j.hourly.temperature_2m[i]),
      code: pick((j) => j.hourly.weather_code[i]),
      pop: best.hourly.precipitation_probability?.[i] ?? null,
    });
  }
  return {
    source: src,
    now: { temp: pick((j) => j.current.temperature_2m), code: pick((j) => j.current.weather_code), isDay: pick((j) => j.current.is_day) },
    today: {
      max: pick((j) => j.daily.temperature_2m_max[0]), min: pick((j) => j.daily.temperature_2m_min[0]),
      pop: best.daily.precipitation_probability_max?.[0] ?? null,
    },
    hourly,
    air,
  };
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
      data = rows.map((r: any) => ({
        date: r.AA_YMD, name: r.EVENT_NM, holiday: r.SBTR_DD_SC_NM === "휴업일",
        dayKind: r.SBTR_DD_SC_NM,   // 휴업일 / 공휴일 / 해당없음
        // 해당 학년 (학년별 행사 여부 Y 인 학년, 비어 있으면 전체)
        grades: GRADE_FLAGS.map((f, i) => r[`${f}_GRADE_EVENT_YN`] === "Y" ? i + 1 : 0).filter(Boolean),
      }));

    } else if (type === "weather") {
      data = await weather(q.get("lat") ?? "37.488", q.get("lon") ?? "126.676");

    } else {
      return Response.json({ error: "type은 school, meal, timetable, schedule, weather 중 하나" }, { status: 400, headers: CORS });
    }

    return Response.json({ ok: true, keyed: !!KEY, data }, { headers: { ...CORS, "Cache-Control": "public, max-age=600" } });
  } catch (e) {
    return Response.json({ ok: false, error: String((e as Error).message ?? e) }, { status: 502, headers: CORS });
  }
});
