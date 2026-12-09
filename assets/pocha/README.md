# Winter Pojangmacha Tycoon — DEV-001 asset pack

B안 SD 2D 카툰 기반 1차 개발용 정적 PNG. 게임 UI 텍스트는 이미지에 포함하지 않음.

## Assets
- background/winter_stall.png: 세로 배경 (RGB), 캐릭터 없는 장면. 왼쪽 조리대, 오른쪽 대기열.
- owner/owner_default.png: 사장님 상반신 (512x512 RGBA), 집게 든 모습. 조리대 뒤쪽에 배치.
- customers/customer_office.png, customer_resident.png, customer_student.png: 384x640 RGBA. 발 기준점은 캔버스 하단에서 16px 위. 왼쪽을 향하는 대기열용.
- cooking/fish_01_empty.png, fish_02_batter.png, fish_03_filling.png, fish_04_cooked.png, fish_05_burnt.png: 384x256 RGBA. 중앙 정렬. 같은 슬롯에서 상태에 따라 교체. 원본 그림의 철판 모양은 미세하게 다름. 뒤집기/시간 표시/진행률은 코드에서 처리.
- ingredients/ingredient_batter.png, ingredient_red_bean.png: 256x256 RGBA.
- icons/icon_calendar.png, icon_clock.png, icon_coin.png: 192x192 RGBA.

## Integration
- 배경은 화면 폭에 맞춰 배치하고 필요한 경우 중심 또는 위쪽을 기준으로 크롭. 상단 HUD는 코드에서 얹고 어두운 반투명 배경으로 가독성 확보.
- 캐릭터와 재료/슬롯/아이콘은 각각 독립적으로 배치. 슬롯 3x2를 코드로 구현. 좌표와 표시 배율은 실제 UI에 맞춰 조정.
- 주문 수량, 가격, 타이머, 버튼, 말풍선, 진행 막대, 완료/뒤집기 표시는 이미지에 굽지 않고 코드로 표현.
- 사장님은 상반신 정적 에셋이며 실제 손동작 애니메이션은 미포함. 배경과 캐릭터가 별도 제작되어 실제 합성 시 크기와 가림 순서 조정이 필요. 일부 스프라이트는 원본 시트에서 잘라 배경을 제거했으므로 외곽 가장자리와 철판 정렬은 실기기에서 검수 권장.
- 파일 크기(캔버스)는 정규화한 것이며 원본 생성 해상도 이상의 디테일을 의미하지 않음.
