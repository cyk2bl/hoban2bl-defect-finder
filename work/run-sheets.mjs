// 안티그래비티(Gemini) 도면 판독: 전등(01~09)·전열(10~18) 시트 → sheet_<타입>_<종류>.json
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
const ROOT = "G:\\내 드라이브\\Claude", WORK = `${ROOT}\\사전점검하자\\work\\sheets`;
const TYPES = ["66A", "66B", "84A", "84B", "84C", "84D", "84E", "84F", "99A"];
const P_LIGHT = `이 이미지는 아파트 단위세대 "전등설비 평면도"다. 보이는 것만 읽고, 추측·계산으로 채우지 마라(못 읽으면 null).
1) title: 도면 제목(타입명 포함) 그대로.
2) legend: 범례표의 [기호 설명] 목록 전부.
3) notes: 범례 아래·주기(NOTE)·표 안의 문장과 숫자(조명밀도, 에너지 관련 표 등) 그대로.
4) rooms: 실 이름(도면 표기 그대로: 현관, 거실, 주방/식당, 침실1, 욕실1, 드레스룸, 발코니1, 대피공간, 실외기 설치공간, 펜트리 등)마다
   그 실 안에 그려진 조명기구·스위치·감지기·센서·기타 기호를 범례 설명 이름으로 세어라. 예: {"name":"거실","items":[{"symbol":"LED 매입등","count":4},{"symbol":"스위치 2구","count":1}]}
   개수가 불확실하면 "uncertain":true 를 붙여라.
JSON만 출력: {"title":"","legend":[{"symbol":"","desc":""}],"notes":[""],"rooms":[{"name":"","items":[{"symbol":"","count":0,"uncertain":false}]}]}`;
const P_POWER = `이 이미지는 아파트 단위세대 "전열설비 평면도"다. 보이는 것만 읽고, 추측·계산으로 채우지 마라(못 읽으면 null).
1) title: 도면 제목(타입명 포함) 그대로.
2) legend: 범례표의 [기호 설명] 목록 전부.
3) standbyTable: "대기전력자동차단콘센트 비율" 표의 숫자 그대로 {"total":전체 콘센트 수량,"hvacZones":냉난방구역 수량,"standby":대기전력 자동차단 콘센트,"ratio":"적용비율"}.
4) panel: "세대 분전반 결선도"의 메인 차단기와 회로 목록 [{"circuit":"1 전등","breaker":"RCBO 2P 32/20AT"}].
5) notes: 주기 문장 그대로.
6) rooms: 실 이름(도면 표기 그대로)마다 그 실 안의 콘센트 기호를 종류별로 세어라: 일반 1구, 일반 2구, 대기전력자동차단 콘센트, WP(방수형), AC(에어컨), 일괄소등스위치, 세대분전반, 배기휀 JOINT BOX 등 범례 이름 사용.
   예: {"name":"침실1","items":[{"symbol":"일반 콘센트 2구","count":2},{"symbol":"대기전력자동차단 콘센트","count":1}]}. 불확실하면 "uncertain":true.
JSON만 출력: {"title":"","legend":[],"standbyTable":{},"panel":[],"notes":[],"rooms":[{"name":"","items":[{"symbol":"","count":0,"uncertain":false}]}]}`;
const want = process.argv.slice(2);
const jobs = [];
TYPES.forEach((t, i) => {
  jobs.push([String(i + 1).padStart(2, "0"), t, "light", P_LIGHT]);
  jobs.push([String(i + 10).padStart(2, "0"), t, "power", P_POWER]);
});
// 전열(콘센트) 시트 먼저 — 수량표가 있어 대조 가치가 큼
jobs.sort((a, b) => (a[2] === "power" ? 0 : 1) - (b[2] === "power" ? 0 : 1));
const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
for (const [no, t, kind, prompt] of jobs) {
  if (want.length && !want.includes(t)) continue;
  const out = `${WORK}\\sheet_${t}_${kind}.json`;
  if (existsSync(out)) continue;
  console.log(`>> ${no} ${t} ${kind}`);
  for (let k = 0; k < 4; k++) {
    try {
      // 사용자 규칙: Hydrogen 아래로 내려가지 않음(--min)
      execFileSync("C:\\Program Files\\nodejs\\node.exe",
        [`${ROOT}\\ask-gemini.mjs`, "-m", "gemini-4-hydrogen", "--min", "gemini-4-hydrogen", "-t", "high", "--json", "-o", out, "-i", `${ROOT}\\도면\\${no}_전1.PNG`, prompt],
        { stdio: ["ignore", "ignore", "inherit"], timeout: 600000 });
      break;
    } catch (e) { console.log(`   retry ${k + 1} ${t} ${kind} (60s 대기)`); sleep(60000); }
  }
}
console.log("done");
