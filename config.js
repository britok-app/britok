// 배포할 때 이 파일만 고치면 됩니다.
// owner : GitHub 사용자 이름 (비어 있으면 GitHub 링크와 다운로드 버튼이 '준비 중'으로 나옵니다)
// ready : 릴리스에 파일을 올린 뒤 true
// size  : 화면에 보여 줄 크기 (예: '180MB'), 비우면 표시하지 않음
// contact : 문의 이메일. 비우면 GitHub 이슈 주소를 보여 줍니다
window.BRITOK = {
  owner: 'britok-app',
  repo: 'britok',
  version: '0.3.10',
  contact: '',
  win: { file: 'Britok-Setup-x64.exe', size: '214MB', ready: true },
  mac: { file: 'Britok-mac-arm64.dmg', size: '', ready: false },
};
