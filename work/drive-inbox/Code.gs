/**
 * 2BL 사전점검 하자 접수함 — 입예협 구글 드라이브에 동·호별로 자동 저장
 * 입예협 담당자가 자기 구글 계정의 script.google.com 에 붙여 넣고 '웹 앱'으로 배포합니다.
 * 스크립트 속성: CODE(입주민에게 알려줄 접수 코드, 필수), ROOT_ID(저장 폴더 ID, 없으면 자동 생성)
 */
var ROOT_NAME = '2BL 사전점검 하자 접수';
var MAX_BYTES = 8 * 1024 * 1024; // 파일 하나 최대 8MB
var MIMES = { 'image/jpeg': 1, 'text/html': 1, 'text/csv': 1 };

function doGet() { return out({ ok: true, service: ROOT_NAME }); }

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var p = JSON.parse(e.postData.contents);
    var props = PropertiesService.getScriptProperties();
    var code = props.getProperty('CODE');
    if (!code) return out({ ok: false, error: '접수함에 CODE가 설정되지 않았습니다(입예협 문의)' });
    if (String(p.code || '') !== code) return out({ ok: false, error: '입예협 코드가 맞지 않습니다' });
    var dong = String(p.dong || '').replace(/\D/g, ''), ho = String(p.ho || '').replace(/\D/g, '');
    if (!dong || !ho || dong.length > 4 || ho.length > 5) return out({ ok: false, error: '동·호수를 숫자로 적어 주세요' });
    if (!MIMES[p.mime]) return out({ ok: false, error: '받을 수 없는 파일 형식입니다' });
    var bytes = Utilities.base64Decode(String(p.data || ''));
    if (!bytes.length || bytes.length > MAX_BYTES) return out({ ok: false, error: '파일 크기가 0이거나 8MB를 넘습니다' });
    var name = String(p.name || 'file').replace(/[\\\/:*?"<>|]/g, '_').slice(0, 120);
    lock.waitLock(20000);
    var folder = sub(sub(root(props), dong + '동'), dong + '동 ' + ho + '호');
    var f = folder.createFile(Utilities.newBlob(bytes, p.mime, name));
    f.setDescription('타입 ' + String(p.type || '').slice(0, 10) + ' · ' + new Date().toISOString());
    return out({ ok: true, id: f.getId() });
  } catch (err) {
    return out({ ok: false, error: '접수함 오류: ' + err.message });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

function root(props) {
  var id = props.getProperty('ROOT_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (x) {} }
  var it = DriveApp.getFoldersByName(ROOT_NAME);
  var f = it.hasNext() ? it.next() : DriveApp.createFolder(ROOT_NAME);
  props.setProperty('ROOT_ID', f.getId());
  return f;
}
function sub(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/** 배포 전에 한 번 실행: 드라이브 권한 승인 + 폴더 만들기 */
function setup() {
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('CODE')) throw new Error('먼저 프로젝트 설정 → 스크립트 속성에 CODE 를 추가하세요');
  Logger.log('저장 폴더: ' + root(props).getUrl());
}
