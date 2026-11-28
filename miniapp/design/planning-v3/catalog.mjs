// Existing product journeys and missing states. No new policy is approved here.
export const groups = {
  A: '01 · 진입과 공간 생성', B: '02 · 홈과 공간 선택',
  C: '03 · 물품과 재고', D: '04 · 초대와 멤버',
  E: '05 · 가구 설정과 분리', F: '06 · 정책 검토',
};
const p = (text) => ({type:'paragraph', text});
const note = (title,text,tone='neutral') => ({type:'notice',title,text,tone});
const field = (label,value,help='',error=false) => ({type:'field',label,value,help,error});
const option = (title,text,selected=false) => ({type:'option',title,text,selected});
const row = (title,text='',icon='chevronRight') => ({type:'row',title,text,icon});
const action = (label,target=null,kind='primary',disabled=false) => ({label,target,kind,disabled});
const screen = (id,name,title,subtitle,body,actions,meta={}) => ({id,name,group:id[0],title,subtitle,body,actions,status:'기존 요구사항',basis:['miniapp/design/wireframes.html'],issues:[],gaps:[],...meta});
const v2 = {basis:['miniapp/design/wireframes-v2.html','docs/09-household-v2-requirements.md']};
const supplement = {status:'누락 상태 보완'};
const proposal = {status:'검토 제안'};
const contract = {status:'계약 필요'};
const types = (selected) => [option('1인가구','나만의 공간에서 혼자 관리해요',selected==='SINGLE'),option('다인가구','가족이나 동거인과 함께 관리해요',selected==='FAMILY')];
const keep = note('기존 가구는 그대로예요','남은 구성원의 물품·기록·초대 코드는 유지돼요. 다른 공간의 소속도 바뀌지 않아요.','info');
const invalidate = note('기존 초대 링크가 만료돼요','이미 공유한 링크도 더 이상 사용할 수 없어요. 물품과 변경 기록은 그대로 유지돼요.','warning');
export const screens = [
screen('A00','자동 사용자 확인','내 살림을 불러오고 있어요','잠시만 기다려 주세요.',[{type:'skeleton'}],[],{basis:['docs/02-user-handoff.md','miniapp/src/App.tsx']}),
screen('A01','처음 시작','혼자도, 함께도\n살림을 간편하게','나만의 생필품을 관리하거나 가족·동거인과 남은 수량을 함께 확인해요.',[{type:'brand'},p('로그인 화면 없이 바로 시작해요.')],[action('내 살림 시작하기','A02'),action('초대로 참여하기','D01','secondary')],{issues:['ROJ-17']}),
screen('A02','유형 미선택','누구와 함께\n살림을 관리하나요?','나에게 맞는 가구 유형을 선택해 주세요.',types(null),[action('다음',null,'primary',true),action('초대로 참여하기','D01','secondary')],{...v2,issues:['ROJ-17'],gaps:['G01']}),
screen('A03','유형 선택','누구와 함께\n살림을 관리하나요?','나중에 설정에서 바꿀 수 있어요.',types('SINGLE'),[action('다음','A04')],{...v2,issues:['ROJ-17']}),
screen('A04','공간 이름과 내 이름','내 살림 공간의\n이름을 지어주세요','선택한 유형 · 1인가구',[field('공간 이름','나의 살림'),field('이 공간에서 쓸 내 이름','준','멤버들에게 이 이름으로 보여요.'),note('혼자 관리하는 공간이에요','누군가를 초대하려면 다인가구로 변경해 주세요.')],[action('내 살림 시작하기','B02'),action('유형 다시 고르기','A03','secondary')],{...v2,issues:['ROJ-17'],gaps:['G01']}),
screen('A05','생성 입력 오류','이름을 확인해 주세요','입력한 내용은 그대로 남아 있어요.',[field('공간 이름','','공간 이름을 입력해 주세요.',true),field('이 공간에서 쓸 내 이름','준'),note('설정을 이어갈 수 있어요','완료 전 앱을 닫아도 같은 사용자로 돌아오면 입력 중인 설정을 이어가요.')],[action('내 살림 시작하기',null,'primary',true)],{...supplement,issues:['ROJ-17'],gaps:['G01']}),
screen('A06','생성 결과 미확인','공간이 만들어졌는지\n확인하고 있어요','연결이 끊겨 처리 결과를 받지 못했어요.',[note('다시 만들지 말고 먼저 확인해요','내 공간 목록을 다시 확인해 주세요. 목록을 불러오지 못했다면 생성 실패로 단정하지 않아요.','warning')],[action('내 공간 다시 확인','B06')],{...proposal,issues:['ROJ-17'],gaps:['G21']}),
screen('A07','사용자 확인 실패','연결하지 못했어요','연결 상태를 확인하고 다시 시도해 주세요.',[note('살림 정보는 삭제되지 않아요','사용자 확인을 마친 뒤 기존 공간을 다시 불러와요.')],[action('다시 시도','A00')],{...supplement,basis:['miniapp/src/session.tsx','docs/02-user-handoff.md']}),
screen('B01','부족 목록','우리집','다인가구 · 멤버 4명',[{type:'summary',title:'부족한 물품 2개',text:'전체 물품 5개'},{type:'tabs',labels:['부족 2','전체 5']},{type:'stockrow',name:'치약',quantity:1,unit:'개',threshold:2},{type:'stockrow',name:'주방세제',quantity:0,unit:'개',threshold:1},p('현재 재고와 변경할 수량은 달라요.')],[action('물품 추가','C01'),action('공간 선택','B06','secondary')],{issues:['ROJ-37','ROJ-31'],gaps:['G02']}),
screen('B02','첫 물품 없음','나의 살림','1인가구',[note('아직 등록한 물품이 없어요','자주 쓰는 생필품부터 하나씩 등록해 보세요.','info')],[action('첫 물품 등록하기','C01'),action('내 설정','E01','secondary')],{...supplement,issues:['ROJ-35'],gaps:['G04']}),
screen('B03','부족한 물품 없음','우리집','다인가구 · 멤버 4명',[{type:'summary',title:'부족한 물품이 없어요',text:'전체 물품 5개'},{type:'tabs',labels:['부족 0','전체 5']},note('여유 있는 물품도 볼 수 있어요','전체 목록에서 남은 수량을 확인해 주세요.')],[action('전체 물품 보기','B01')],{...supplement,issues:['ROJ-35'],gaps:['G04']}),
screen('B04','목록 조회 실패','물품을 불러오지\n못했어요','연결 상태를 확인하고 다시 시도해 주세요.',[note('목록을 다시 확인해요','조회하지 못한 상태예요. 등록한 물품이 없다는 뜻은 아니에요.')],[action('다시 불러오기','B01'),action('다른 공간 선택','B06','secondary')],{...supplement,issues:['ROJ-35'],gaps:['G03','G04']}),
screen('B05','내 공간 조회 실패','내 공간을 확인하지\n못했어요','잠시 후 다시 확인해 주세요.',[note('기존 공간부터 확인해요','새 공간을 만들기 전에 참여 중인 공간을 다시 불러와요.')],[action('다시 확인','B06')],{...supplement,issues:['ROJ-35'],gaps:['G03']}),
screen('B06','여러 공간 선택','내 공간','지금 관리할 공간을 선택해 주세요.',[option('우리집','다인가구 · 가구장',true),option('자취방','1인가구 · 가구장'),option('함께 쓰는 작업실','다인가구 · 구성원')],[action('선택한 공간 열기','B01'),action('새 공간 만들기','A02','secondary')],{issues:['ROJ-29'],gaps:['G03']}),
screen('B07','선택 공간 접근 불가','이 공간을\n열 수 없어요','현재 참여 중인 공간을 다시 확인해 주세요.',[note('다른 공간은 계속 이용할 수 있어요','선택한 공간의 정보는 표시하지 않아요. 다른 공간의 소속과 물품은 그대로예요.')],[action('내 공간 확인','B06')],{...supplement,issues:['ROJ-29','ROJ-35'],gaps:['G04']}),
screen('C01','물품 등록','물품 추가','현재 공간 · 우리집',[field('이름','치약'),{type:'chips',labels:['욕실','청소','세탁','주방','기타']},field('단위','개'),row('지금 수량','2개','none'),row('부족 기준','1개','none'),p('부족 기준 이하가 되면 부족으로 표시돼요.')],[action('저장','C02')],{issues:['ROJ-36'],gaps:['G14']}),
screen('C02','물품 상세','치약','욕실',[{type:'quantity',value:2,unit:'개',low:false},{type:'delta',value:1,current:2},p('가운데 숫자는 변경할 수량이에요.\n− 사용 · + 추가 · 숫자를 눌러 변경'),row('부족 기준','1개','none'),row('변경 이력','엄마 · 3 → 2 · 오늘 14:02','none')],[action('다 썼어요','C10','secondary'),action('물품 수정','C03','secondary')],{issues:['ROJ-37'],gaps:['G02']}),
screen('C03','물품 정보 수정','물품 수정','현재 재고는 수량 조절기에서 바꿀 수 있어요.',[field('이름','치약'),{type:'chips',labels:['욕실','청소','세탁','주방','기타']},field('단위','개'),row('부족 기준','1개','none'),note('현재 재고 2개','물품 정보를 수정해도 재고가 임의로 바뀌지 않아요.')],[action('저장','C02'),action('취소','C02','secondary')],{issues:['ROJ-36'],gaps:['G14']}),
screen('C04','변경량 입력','변경할 수량','현재 남은 수량 · 2개',[field('추가하거나 사용할 수량','1'),note('확인만 하면 재고는 바뀌지 않아요','돌아온 화면에서 사용 또는 추가를 눌러 적용해요.','info')],[action('확인','C02'),action('취소','C02','secondary')],{issues:['ROJ-37'],gaps:['G02']}),
screen('C05','동시 수량 충돌','수량이 먼저 바뀌었어요','다른 구성원이 먼저 수량을 바꿨어요.',[{type:'quantity',value:3,unit:'개',low:false},note('내 변경은 적용하지 않았어요','최신 수량 3개로 맞췄어요. 다시 확인한 뒤 사용하거나 추가해 주세요.','warning')],[action('최신 수량 확인','C02')],{...supplement,issues:['ROJ-37'],gaps:['G21']}),
screen('C06','상세 조회 실패','물품을 불러오지\n못했어요','연결 상태를 확인하고 다시 시도해 주세요.',[note('변경하지 않았어요','물품 정보가 확인될 때까지 수량 변경을 실행하지 않아요.')],[action('다시 불러오기','C02'),action('목록으로','B01','secondary')],{...supplement,issues:['ROJ-35'],gaps:['G04']}),
screen('C07','이력 조회 실패','치약','현재 재고 정보는 확인했어요.',[{type:'quantity',value:2,unit:'개'},note('변경 이력을 불러오지 못했어요','현재 재고와 이력 조회는 별도로 확인해요. 이력이 없다는 뜻은 아니에요.')],[action('이력 다시 불러오기','C02'),action('목록으로','B01','secondary')],{...supplement,issues:['ROJ-35'],gaps:['G04']}),
screen('C08','차감 불가','치약','현재 재고보다 많이 사용할 수 없어요.',[{type:'quantity',value:0,unit:'개',low:true},{type:'delta',value:1,current:0},note('지금 남은 수량이 없어요','수량을 추가하거나 실제 재고를 확인해 주세요.')],[action('1개 사용',null,'primary',true),action('변경량 수정','C04','secondary')],{...supplement,issues:['ROJ-37'],gaps:['G02']}),
screen('C09','물품 입력 오류','입력 내용을\n확인해 주세요','입력 중인 값은 그대로 남아 있어요.',[field('물품 이름','','물품 이름을 입력해 주세요.',true),field('단위','개'),note('기존 값은 잘라내지 않아요','긴 이름이나 큰 수량이 저장돼 있어도 화면을 여는 것만으로 바뀌지 않아요.')],[action('저장',null,'primary',true)],{...proposal,issues:['ROJ-36'],gaps:['G14']}),
screen('D01','초대 링크 입력','초대로 참여하기','받은 초대 링크 전체를 붙여 넣어 주세요.',[field('초대 링크','https://…'),p('링크를 확인한 뒤 참여할 수 있어요.')],[action('초대 확인하기','D02')],{basis:['miniapp/src/pages/JoinInvitationPage.tsx'],issues:['ROJ-17']}),
screen('D02','초대 수락','우리집에\n초대받았어요','참여하면 물품과 남은 수량을 함께 볼 수 있어요.',[field('이 공간에서 쓸 내 이름','준'),note('참여하기를 누르면 함께 관리해요','링크를 확인하는 동안에는 아직 구성원이 아니에요.')],[action('참여하기','B01'),action('나중에','A01','secondary')],{issues:['ROJ-34']}),
screen('D03','초대 발급','초대 링크 만들기','현재 공간 · 우리집',[{type:'chips',label:'유효 시간',labels:['1시간','1일','7일']},{type:'chips',label:'참여할 수 있는 사람 수',labels:['1명','3명','5명','10명']},note('발급 직후 링크를 보관해 주세요','닫으면 전체 링크를 다시 볼 수 없어요.')],[action('링크 만들기','D04')],{basis:['miniapp/design/wireframes.html','miniapp/src/pages/MembersPage.tsx']}),
screen('D04','초대 발급 완료','링크가 만들어졌어요','1일 동안 최대 3명이 참여할 수 있어요.',[note('우리집 초대 링크','받은 링크를 공유하거나 복사해 주세요.','info'),p('링크는 지금만 전체를 볼 수 있어요.')],[action('공유하기','D04'),action('복사','D04','secondary'),action('이 링크 취소하기','D22','secondary')]),
screen('D05','공유 실패','링크를 공유하지\n못했어요','초대 링크는 만들어진 상태예요.',[note('같은 링크로 다시 공유해요','새 링크를 만들지 않아도 돼요. 공유를 닫아도 초대는 취소되지 않아요.','warning')],[action('공유 다시 시도','D04'),action('링크 복사','D04','secondary')],{...proposal,gaps:['G12']}),
screen('D06','링크 취소 실패','링크를 취소하지\n못했어요','아직 사용할 수 있는 링크일 수 있어요.',[note('취소 상태를 다시 확인해 주세요','발급한 링크를 유지한 채 다시 취소할 수 있어요.','warning')],[action('다시 취소하기','D22'),action('발급 결과로','D04','secondary')],{...proposal,gaps:['G13']}),
screen('D07','초대 불가','더 이상 쓸 수 없는\n초대 링크예요','만료되었거나 사용이 끝난 링크예요.',[p('초대한 사람에게 새 링크를 받아 주세요.')],[action('내 공간으로','B06')],{issues:['ROJ-25'],gaps:['G10']}),
screen('D08','설정 변경 만료','가구 설정이 바뀌어\n초대가 만료됐어요','이 링크로는 새로 참여할 수 없어요.',[p('초대한 사람에게 새 초대 링크를 요청해 주세요.')],[action('내 공간으로','B06')],{...contract,issues:['ROJ-25'],gaps:['G10']}),
screen('D09','초대 확인 실패','초대를 확인하지\n못했어요','연결 상태를 확인하고 다시 시도해 주세요.',[note('아직 만료된 것으로 판단하지 않아요','확인하지 못한 상태예요. 초대 정보를 다시 불러와요.')],[action('다시 확인','D02')],{...supplement,issues:['ROJ-25'],gaps:['G10']}),
screen('D10','기존 멤버 재진입','이미 함께하는\n공간이에요','우리집으로 이동해요.',[note('다시 참여할 필요 없어요','기존 이름과 참여 정보를 그대로 사용해요.','info')],[action('우리집 열기','B01')],{...contract,issues:['ROJ-34'],gaps:['G11']}),
screen('D11','가구장 멤버 목록','멤버 4명','우리집 · 다인가구',[row('내 설정','다인가구 · 가구장','settings'),row('준','가구장 · 나','more'),row('민지','구성원','more'),row('지훈','구성원','more'),row('하나','구성원','more')],[action('초대 링크 만들기','D03'),action('가구장 넘기기','D14','secondary')],{issues:['ROJ-18'],gaps:['G19']}),
screen('D12','일반 구성원 목록','멤버 4명','우리집 · 다인가구',[row('내 설정','다인가구 · 구성원','settings'),row('민지','가구장','none'),row('준','구성원 · 나','more'),row('지훈','구성원','none'),note('내 참여만 바꿀 수 있어요','다른 구성원 관리와 초대 링크 발급은 가구장이 할 수 있어요.')],[action('공간 나가기','D15','secondary')],{...supplement,gaps:['G19']}),
screen('D13','SINGLE 멤버','멤버 1명','나의 살림 · 1인가구',[row('내 설정','1인가구 · 가구장','settings'),row('준','가구장 · 나','more'),note('함께 관리하고 싶다면','먼저 같은 공간의 가구 유형을 다인가구로 바꿔 주세요.')],[action('다인가구로 바꾸고 초대하기','E09'),action('공간 해산','D16','secondary')],{...v2,issues:['ROJ-28']}),
screen('D14','단순 권한 양도','민지님에게\n가구장을 넘길까요?','우리집의 관리 권한이 바뀌어요.',[note('나는 구성원으로 남아요','이 동작은 공간을 나가거나 새 1인가구를 만들지 않아요.','warning')],[action('넘기기','D12'),action('취소','D11','secondary')],{...supplement,gaps:['G05','G19']}),
screen('D15','일반 탈퇴','우리집에서\n나갈까요?','나가면 이 공간의 물품을 볼 수 없어요.',[note('새 공간은 만들지 않아요','기존 공간의 물품·기록·다른 구성원은 유지돼요. 다시 참여하려면 초대가 필요해요.')],[action('나가기','B06','danger'),action('취소','D12','secondary')],{...supplement,gaps:['G05']}),
screen('D16','혼자 해산','공간을\n해산할까요?','현재 공간 · 나의 살림',[note('되돌릴 수 없어요','이 공간의 물품·수량 변경 이력·초대·참여 정보가 삭제돼요. 다른 공간은 유지돼요.','danger')],[action('해산하기','B06','danger'),action('취소','D13','secondary')]),
screen('D17','내 이름 수정','내 이름 바꾸기','우리집에서 쓸 이름이에요.',[field('내 이름','준'),note('다른 공간의 이름은 그대로예요','과거 수량 이력에는 변경 당시 이름이 남아요.')],[action('저장','D11'),action('취소','D11','secondary')]),
screen('D18','멤버 내보내기','지훈님을\n내보낼까요?','내보내면 이 공간의 물품을 볼 수 없어요.',[note('다시 참여하려면 초대가 필요해요','이 공간의 물품과 이력은 유지돼요. 다른 소속은 바뀌지 않아요.','warning')],[action('내보내기','D11','danger'),action('취소','D11','secondary')]),
screen('D19','존재하지 않는 초대','초대 링크를\n찾을 수 없어요','받은 링크 전체가 맞는지 확인해 주세요.',[p('다시 확인해도 열리지 않으면 초대한 사람에게 새 링크를 요청해 주세요.')],[action('링크 다시 입력','D01'),action('내 공간으로','B06','secondary')],{...supplement,issues:['ROJ-25'],gaps:['G10']}),
screen('E01','현재 공간 설정','내 설정','현재 공간을 확인하고 변경해 주세요.',[row('우리집','다인가구 · 가구장','none'),row('가구 유형','다인가구','chevronRight'),row('구성원','4명','none'),row('공간 이름','우리집','pencil')],[action('가구 유형 변경','E02'),action('공간 이름 변경','E15','secondary')],{...v2,issues:['ROJ-18']}),
screen('E02','현재 유형 무변경','어떻게 살림을\n관리할까요?','현재 공간 · 우리집',types('FAMILY'),[action('현재 가구 유형이에요',null,'primary',true),action('1인가구 선택','E03','secondary')],{...v2,issues:['ROJ-18']}),
screen('E03','가구장 분리 안내','나만의 공간에서\n관리할까요?','현재 공간 · 우리집 · 멤버 4명',[...types('SINGLE'),note('기존 가구에서 나와요','다른 구성원에게 가구장을 넘긴 뒤 빈 새 1인가구를 시작해요.')],[action('다음','E04')],{...v2,issues:['ROJ-19']}),
screen('E04','양도 대상 선택','누구에게 우리집을\n맡길까요?','선택한 구성원이 새 가구장이 돼요.',[option('민지','우리집 구성원',true),option('지훈','우리집 구성원'),option('하나','우리집 구성원'),p('상대의 수락 없이 마지막 확인 즉시 양도돼요.')],[action('선택한 구성원에게 양도하기','E05')],{...v2,issues:['ROJ-19']}),
screen('E05','가구장 분리 최종 확인','우리집을 나와\n1인가구를 시작할까요?','아직 변경되지 않았어요.',[row('새 가구장','민지','none'),row('내 소속','빈 새 1인가구','none'),row('기존 물품·기록','우리집에 유지','none'),keep],[action('양도하고 1인가구 시작','E11'),action('취소','E01','secondary')],{...v2,issues:['ROJ-19'],gaps:['G05']}),
screen('E06','구성원 분리 최종 확인','우리집에서 나와\n혼자 관리할까요?','현재 공간 · 우리집 · 구성원',[row('내 소속','빈 새 1인가구','none'),row('우리집 가구장','변경 없음','none'),row('기존 물품·기록','우리집에 유지','none'),keep],[action('나와서 1인가구 시작','E18'),action('취소','D12','secondary')],{...v2,issues:['ROJ-19'],gaps:['G06']}),
screen('E07','혼자 OWNER 유형 변경','이 공간을\n1인가구로 바꿀까요?','현재 공간 · 우리집 · 멤버 1명',[row('변경 후 공간','같은 우리집','none'),row('물품·기록','그대로 유지','none'),invalidate],[action('1인가구로 변경','E10'),action('취소','E01','secondary')],{...v2,issues:['ROJ-18'],gaps:['G05','G06']}),
screen('E08','일반 구성원 권한','내 설정','현재 공간 · 우리집',[row('내 역할','구성원','none'),note('공간 유형은 가구장만 바꿀 수 있어요','나만 나와 새 1인가구를 시작할 수 있어요. 다른 구성원은 그대로 남아요.')],[action('나와서 1인가구 시작','E06'),action('현재 공간으로','B01','secondary')],{...v2,issues:['ROJ-18','ROJ-19'],gaps:['G06']}),
screen('E09','SINGLE→FAMILY 확인','함께 관리하는\n공간으로 바꿀까요?','현재 공간 · 나의 살림',[row('변경 후 공간','같은 나의 살림','none'),row('물품·기록','그대로 유지','none'),invalidate,p('변경한 뒤 초대할 수 있어요. 혼자여도 다인가구로 유지돼요.')],[action('다인가구로 변경','E16'),action('취소','D13','secondary')],{...v2,issues:['ROJ-18','ROJ-28'],gaps:['G05']}),
screen('E10','같은 공간 변경 완료','관리 방식이\n바뀌었어요','기존 물품과 기록은 그대로예요.',[note('우리집 · 1인가구','같은 공간에서 계속 관리해요. 새 공간을 만든 것이 아니에요.','info')],[action('내 살림 보러 가기','B01')],{...v2,issues:['ROJ-18'],gaps:['G05']}),
screen('E11','전환 처리 중','변경 내용을\n적용하고 있어요','잠시만 기다려 주세요.',[{type:'skeleton'},p('가구장 양도와 내 이동을 함께 처리해요.')],[action('처리 중',null,'primary',true)],{...supplement,issues:['ROJ-19'],gaps:['G09']}),
screen('E12','본인 분리 완료','나만의 살림 공간이\n준비됐어요','민지님에게 우리집을 맡겼어요.',[note('나의 살림 · 1인가구','물품 없이 시작하는 새 공간이에요.','info'),keep],[action('내 살림 보러 가기','B02')],{...v2,issues:['ROJ-27','ROJ-32'],gaps:['G08']}),
screen('E13','양도 대상 변경 실패','구성원을 다시\n선택해 주세요','선택한 구성원의 정보가 달라졌어요.',[note('이번 변경은 완료하지 않았어요','최신 구성원 목록을 확인한 뒤 다시 선택해 주세요.','warning'),option('하나','현재 참여 중인 구성원')],[action('구성원 다시 확인','E04'),action('취소','E01','secondary')],{...supplement,issues:['ROJ-29'],gaps:['G07']}),
screen('E14','전환 결과 미확인','처리 결과를\n확인하지 못했어요','연결이 끊겨 응답을 받지 못했어요.',[note('다시 전환하지 말고 확인해요','변경이 완료되었을 수 있어요. 중복 요청 없이 내 공간을 먼저 확인해 주세요.','warning')],[action('내 공간 확인','B06')],{...contract,issues:['ROJ-26'],gaps:['G09']}),
screen('E15','공간 이름 변경','공간 이름 바꾸기','현재 공간 · 우리집',[field('공간 이름','우리집'),note('물품과 구성원은 그대로예요','이름만 바뀌어요. 다른 공간의 이름에는 영향을 주지 않아요.')],[action('저장','E01'),action('취소','E01','secondary')],{...v2,issues:['ROJ-18']}),
screen('E16','FAMILY 변경 완료','함께 관리할\n준비가 됐어요','기존 물품과 기록은 그대로예요.',[note('나의 살림 · 다인가구','지금 초대하거나 나중에 초대할 수 있어요.','info')],[action('내 살림 보러 가기','B01'),action('구성원 초대하기','D03','secondary')],{...v2,issues:['ROJ-28']}),
screen('F01','알림 정책 비교','알림 정책은\n아직 검토 중이에요','기획 검토용 보드 · 실제 앱 화면 아님',[note('원문 v0.1','부족 진입 시 1회 · 신청/동의 확인 · 수신자별 발송 기록'),note('v1 화면·현재 코드','재고 0 진입 뒤 지연 · 반복 · 변경자 제외'),note('결정할 내용','조건·반복·수신자·동의/철회·실패 재시도. 한 안을 승인된 정책으로 표시하지 않아요.','warning')],[],{status:'정책 미정',basis:['docs/01-product-plan.md','docs/05-alert-template.md'],issues:['ROJ-30','ROJ-23'],gaps:['G15','G16']}),
screen('F02','알림 진입 검토','알림에서 어디로\n이동할까요?','기획 검토용 보드 · 실제 앱 화면 아님',[note('현재 랜딩','/items · 물품 목록'),note('v1 화면의 설명','해당 물품 상세'),note('필요한 확인','대상 가구/물품 식별과 접근 상실·삭제·이미 보충된 상태의 처리. 목록 랜딩을 상세 완료로 보고하지 않아요.','warning')],[],{status:'정책 미정',issues:['ROJ-30'],gaps:['G17']}),
screen('F03','물품 이름 복사 실패','물품 이름을\n복사하지 못했어요','치약',[p('토스 앱의 쇼핑에서 물품 이름을 직접 검색해 주세요.'),note('재고는 바뀌지 않아요','쇼핑 안내는 구매 완료나 자동 재고 추가를 뜻하지 않아요.')],[action('확인','C02')],{...supplement,basis:['miniapp/src/lib/shop.ts'],gaps:['G18']}),
screen('F04','구버전 안내 검토','최신 버전 안내','기획 검토용 보드 · 실제 앱 화면 아님',[note('기존 앱은 유형 없이 생성해요','새 계약은 가구 유형을 필수로 받아요.'),note('호환 정책을 먼저 결정해요','서버 임시 기본 유형 또는 업데이트 유도·배포 순서 중 승인된 정책이 필요해요. 강제 업데이트를 임의로 추가하지 않아요.','warning')],[],{status:'정책 미정',issues:['ROJ-20'],gaps:['G20']}),
screen('A08','다인가구 공간 생성','함께 쓸 공간의\n이름을 지어주세요','선택한 유형 · 다인가구',[field('공간 이름','우리집'),field('이 공간에서 쓸 내 이름','준','이 공간의 첫 가구장이 돼요.'),note('초대는 만든 다음에 해요','공간을 만든 뒤 멤버 화면에서 초대 링크를 공유할 수 있어요.')],[action('우리집 시작하기','B09'),action('유형 다시 고르기','A03','secondary')],{...v2,issues:['ROJ-17']}),
screen('B08','전체 목록','우리집','다인가구 · 멤버 4명',[{type:'tabs',labels:['전체 5','부족 2']},row('치약','남은 수량 1개 · 부족 기준 2개','chevronRight'),row('주방세제','남은 수량 0개 · 부족 기준 1개','chevronRight'),row('세탁세제','남은 수량 3개 · 부족 기준 1개','chevronRight'),row('휴지','남은 수량 8개 · 부족 기준 2개','chevronRight')],[action('물품 추가','C01'),action('멤버 보기','D11','secondary')],{issues:['ROJ-31','ROJ-37']}),
screen('C10','소진된 물품 상세','치약','욕실 · 부족',[{type:'quantity',value:0,unit:'개'},{type:'delta',value:1,current:0},p('현재 재고 0개 · 변경량 기본 1\n사용은 비활성, 추가는 계속할 수 있어요.'),row('변경 이력','준 · 2 → 0 · 방금','none')],[action('사러 가기','C11'),action('물품 수정','C03','secondary')],{gaps:['G02','G18']}),
screen('C11','물품 이름 복사 완료','치약을\n사러 가볼까요?','물품 이름을 복사했어요.',[note('토스 쇼핑에서 검색해 주세요','토스 앱 아래의 쇼핑 탭에서 붙여넣어 검색할 수 있어요.','info'),p('구매해도 재고가 자동으로 추가되지 않아요. 물품을 받은 뒤 수량을 추가해 주세요.')],[action('확인','C10')],{gaps:['G18']}),
screen('D20','내 멤버 메뉴','내 참여 관리','우리집 · 가구장',[row('내 이름 바꾸기','이 공간의 이름만 변경해요','pencil'),row('가구장 넘기기','나는 구성원으로 남아요','chevronRight'),note('공간을 나가려면','다른 구성원에게 가구장을 넘겨 주세요.')],[action('내 이름 바꾸기','D17'),action('가구장 넘기기','D14','secondary'),action('닫기','D11','secondary')],{gaps:['G19']}),
screen('D21','가구장 탈퇴 제한','먼저 가구장을\n넘겨 주세요','다른 구성원이 함께하는 공간이에요.',[note('우리집은 계속 유지돼요','가구장을 넘긴 뒤 나가거나, 내 설정에서 새 1인가구로 분리할 수 있어요.')],[action('가구장 넘기기','D14'),action('내 설정','E01','secondary')],{...v2,gaps:['G05','G19']}),
screen('D22','초대 취소 완료','초대를 취소했어요','이 링크로는 새로 참여할 수 없어요.',[note('이미 참여한 멤버는 그대로예요','다시 초대하려면 새 링크를 만들어 주세요.','info')],[action('멤버로 돌아가기','D11'),action('새 링크 만들기','D03','secondary')],{...supplement,gaps:['G13']}),
screen('E17','구성원 분리 완료','나만의 살림 공간이\n준비됐어요','우리집에서 나와 새 공간을 시작해요.',[note('나의 살림 · 1인가구','물품 없이 시작하는 새 공간이에요.','info'),keep],[action('내 살림 보러 가기','B02')],{...v2,issues:['ROJ-27','ROJ-32'],gaps:['G08']}),
screen('F05','푸시 문구 검토','재고 소진','알림 미리보기 · 발송 조건은 미확정',[note('살림잇다','치약 재고가 없어요.','info'),p('알림의 문구와 랜딩을 확인하는 디자인 검토입니다. 발송 주기·수신 대상·동의 조건을 확정한 것이 아니에요.')],[action('현재 목록 랜딩 보기','B08'),action('상세 랜딩 검토','C10','secondary')],{status:'정책 미정',basis:['docs/05-alert-template.md'],issues:['ROJ-30'],gaps:['G15','G17']}),
screen('F06','알림 동의 검토','재고가 없으면\n알려드릴까요?','동의 흐름 검토안 · 실제 제공 전 정책 확인',[note('알림을 받기 전에','토스 콘솔의 동의 필요 여부와 동의문을 확인해야 해요.'),note('철회 방법도 함께 제공해요','수신 상태 조회·변경 계약을 마련한 뒤 알림 설정으로 연결해요.')],[action('알림 받기',null,'primary',true),action('나중에','B01','secondary')],{status:'정책 미정',basis:['docs/01-product-plan.md','miniapp/design/wireframes.html'],issues:['ROJ-23','ROJ-30'],gaps:['G16']}),
];

screens.push(screen('E18','구성원 분리 처리 중','새 공간을\n준비하고 있어요','잠시만 기다려 주세요.',[{type:'skeleton'},p('기존 가구를 유지하면서 내 새 공간을 만들어요.')],[action('처리 중',null,'primary',true)],{...supplement,issues:['ROJ-19'],gaps:['G09']}));
// Clickable design choices; this is a prototype, not a live API execution.
const bodyRoutes={A02:{0:'A03',1:'A08'},A03:{0:'A04',1:'A08'},B06:{0:'B01',1:'B02',2:'D12'},B08:{1:'C02',2:'C10',3:'C02',4:'C02'},D11:{0:'E01',1:'D20',2:'D14',3:'D18'},D12:{0:'E08',2:'D17'},D13:{0:'E01',1:'D17'},D20:{0:'D17',1:'D14'},E01:{1:'E02',3:'E15'},E02:{0:'E03'},E04:{0:'E05'}};
for(const s of screens){for(const [i,target] of Object.entries(bodyRoutes[s.id]||{}))s.body[Number(i)].target=target;}

screens.push(screen('B09','다인가구 첫 물품 없음','우리집','다인가구 · 가구장',[note('아직 등록한 물품이 없어요','함께 쓰는 생필품부터 하나씩 등록해 보세요.','info')],[action('첫 물품 등록하기','C01'),action('구성원 초대하기','D03','secondary')],{...v2,issues:['ROJ-17','ROJ-35']}));

const backRoutes={A02:'A01',A03:'A02',A04:'A03',A05:'A04',A06:'A04',A07:'A01',A08:'A03',B04:'B01',B05:'B06',B07:'B06',B08:'B01',C01:'B01',C02:'B01',C03:'C02',C04:'C02',C05:'C02',C06:'B01',C07:'C02',C08:'C02',C09:'C01',C10:'B01',C11:'C10',D01:'A01',D02:'D01',D03:'D11',D04:'D11',D05:'D04',D06:'D04',D07:'D01',D08:'D01',D09:'D01',D10:'B01',D11:'B01',D12:'B01',D13:'B02',D14:'D11',D15:'D12',D16:'D13',D17:'D11',D18:'D11',D19:'D01',D20:'D11',D21:'D11',D22:'D11',E01:'B01',E02:'E01',E03:'E02',E04:'E03',E05:'E04',E06:'E08',E07:'E01',E08:'B01',E09:'D13',E13:'E01',E15:'E01',F03:'C02'};
for(const s of screens)s.backTarget=backRoutes[s.id]||null;
