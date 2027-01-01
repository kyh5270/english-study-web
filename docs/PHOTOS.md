# 사진 만들기 (1.9.0)

사진 묘사 문항의 선그림을 사실적인 사진으로 바꾸기 위한 작업 지시서다. 그림 만들기는 Codex가, 앱에 넣기와 검수는 Claude가 한다. 37장 모두 받아 `photos/`에 1200×900 webp로 줄여 넣었다. 원본은 `codex/photos` 브랜치에 있다.

## Codex가 할 일

아래 37장을 하나씩 만들어 `photos/<이름>.png`로 저장한다. 다른 파일은 고치지 않는다.

1. 가로 사진, 4:3에 가깝게, 긴 변 1536px 안팎으로 만든다.
2. 실제 카메라로 찍은 듯한 일상 사진으로 만든다. 그림, 3D, 만화 느낌은 안 된다. 낮은 채도의 자연광, 눈높이, 전체 장면이 보이는 거리로 찍는다.
3. "영어 설명"에 나오는 사람 수, 위치(왼쪽, 오른쪽, 뒤), 행동, 옷 색, 물건이 모두 보여야 한다. 예시 답변이 이 사진을 설명하므로 하나라도 다르면 문항이 틀린다. probably, seems처럼 짐작한 말은 그대로 그리지 않아도 된다.
4. 설명에 없는 눈에 띄는 사람이나 행동을 더하지 않는다.
5. 실존 인물, 상표, 로고, 읽히는 글자를 넣지 않는다. 시험지나 교재의 사진을 본뜨지 않는다.
6. 손가락, 얼굴, 물건 모양이 어색하면 다시 만든다.
7. 만든 뒤 한 장씩 열어 설명과 견주고, 다르면 그 장만 다시 만든다.
8. 끝나면 `codex/photos` 브랜치에 올린다. 합치지 않는다.

## 만들 사진

### `picture-cafe.png` 카페 카운터

- 장면: 장소: 카페 카운터 / 중심 인물: 앞치마를 입은 바리스타가 손님에게 컵을 건넨다 / 주변: 뒤의 메뉴판, 카운터의 커피 기계와 페이스트리 진열장 / 느낌: 평범하고 편안한 일상
- 영어 설명: This picture was taken in a cafe. In the middle, a barista wearing an apron is handing a cup to a customer over the counter. Behind the barista, there is a menu board. On the counter, I can see a coffee machine and a display case with some pastries. It seems like a relaxed, ordinary day.

### `picture-meeting.png` 회의실 발표

- 장면: 장소: 회의실 / 중심 인물: 서서 화면의 막대그래프를 가리키는 여자 / 주변: 노트북이 놓인 탁자에 앉은 세 사람 / 느낌: 집중된 업무 분위기
- 영어 설명: This looks like a meeting room in an office. A woman is standing and pointing at a bar graph on the screen. She seems to be giving a presentation. Three other people are sitting at a table, and there are laptops on it. They appear to be listening carefully, so the atmosphere looks quite serious and focused.

### `picture-market.png` 과일 가게

- 장면: 장소: 야외 시장 / 중심 인물: 차양 아래 과일 상자 뒤에 선 상인, 바구니를 든 손님 / 주변: 뒤쪽의 다른 손님 한 명 / 느낌: 활기찬 장보기
- 영어 설명: This is a picture of an outdoor market. A vendor wearing an apron is standing under an awning, behind some boxes of fruit. In front of the stall, a customer is holding a basket and looks ready to buy something. In the background, I can see another shopper. Overall, it feels like a lively day for grocery shopping.

### `picture-library.png` 도서관

- 장면: 장소: 도서관 / 중심 인물: 책장 높은 곳의 책으로 손을 뻗는 남자 / 주변: 램프가 있는 탁자에서 책을 읽는 두 사람 / 느낌: 조용하고 차분함
- 영어 설명: This picture shows the inside of a library. A man is reaching for a book on a high shelf. He might need to stretch a little to get it. Near him, two people are sitting at a table and reading books. There is also a lamp on the table. I think the place is very quiet and peaceful.

### `picture-bus-stop.png` 버스 정류장

- 장면: 장소: 버스 정류장 / 중심 인물: 기다리는 세 사람 / 세부: 휴대폰을 보는 사람, 우산을 든 사람, 다가오는 버스 / 느낌: 곧 버스를 타게 될 평범한 외출길
- 영어 설명: This picture was taken at a bus stop. There are three people waiting for a bus. One person is looking at a cell phone, probably to pass the time. Another person is holding an umbrella, so maybe it is going to rain. A bus is coming toward the stop, which means they will be able to get on soon.

### `picture-classroom.png` 교실 수업

- 장면: 장소: 교실 / 중심 인물: 칠판 앞에 선 교사 / 주변: 책상에 앉은 학생 네 명, 그중 두 명이 손을 듦, 벽시계 / 느낌: 적극적인 수업
- 영어 설명: This is a classroom. A teacher is standing in front of the blackboard and facing the students. There are four students sitting at their desks. Two of them are raising their hands, maybe because they want to answer a question. I can also see a clock on the wall. The class seems active, and the students look interested.

### `picture-kitchen.png` 함께 요리하기

- 장면: 장소: 가정의 부엌 / 중심 인물: 도마에서 채소를 써는 여자, 냄비를 젓는 남자 / 주변: 벽 선반의 접시와 병, 창문 / 느낌: 함께 식사를 준비하는 따뜻함
- 영어 설명: This picture shows a kitchen. A woman is chopping vegetables on a cutting board. Near her, a man is stirring a pot on the stove. On the wall, there is a shelf with some plates and bottles, and I can see a window too. It looks like they are preparing a meal together, which feels warm.

### `picture-crossing.png` 횡단보도

- 장면: 장소: 도심 거리의 횡단보도 / 중심 인물: 길을 건너는 네 사람 / 주변: 멈춘 자동차 한 대, 신호등, 뒤의 상점 건물 / 느낌: 질서 있는 도시 풍경
- 영어 설명: This is a street scene in a town or city. Four people are walking across the street at a crosswalk. A car has stopped, so the drivers and pedestrians seem to be following the rules. There is a traffic light nearby, and I can see some store buildings in the background. It looks like a typical, orderly day.

### `picture-park.png` 공원에서의 휴식

- 장면: 장소: 공원 / 중심 인물: 벤치에서 책을 읽는 여자, 개를 산책시키는 남자 / 주변: 여러 그루의 나무, 벤치 옆 자전거 / 느낌: 여유로운 휴일
- 영어 설명: This picture was taken in a park. A woman is sitting on a bench and reading a book. Next to the bench, there is a bicycle, which is probably hers. A man is walking his dog, and there are several trees around them. The whole scene looks calm, so I guess it is a relaxing day off.

### `picture-airport.png` 공항 터미널

- 장면: 장소: 공항 터미널 / 중심 인물: 여행 가방을 가진 여행객 세 명 / 세부: 출발 안내판을 올려다보는 사람, 큰 창밖의 비행기 / 느낌: 출발 전의 설렘
- 영어 설명: This is an airport terminal. I can see three travelers with their suitcases. One of them is looking up at the departure board, probably to check the gate or time. Through the large window, there is an airplane outside. They seem to be waiting for their flight, and I imagine they are a little excited about the trip.

### `picture-construction.png` 공사 현장

- 장면: 장소: 공사 현장 / 중심 인물: 안전모와 조끼를 입은 작업자 세 명 / 세부: 사다리 위의 한 명, 도면을 든 한 명, 뒤의 건물 골조, 앞의 주황색 원뿔 / 느낌: 안전에 신경 쓰는 바쁜 현장
- 영어 설명: This picture shows a construction site. Three workers are wearing hard hats and safety vests. One of them is standing on a ladder, and another is holding some building plans. Behind them, there is the frame of a building. In the front, I can see orange cones. Everyone looks busy, but they seem to care about safety.

### `picture-beach.png` 여름 해변

- 장면: 장소: 해변 / 중심 인물: 줄무늬 파라솔 아래 의자에 앉은 여자, 모래성을 만드는 아이 / 주변: 바다의 돛단배 두 척 / 느낌: 한가로운 여름 휴가
- 영어 설명: This is a picture of a beach. A woman is sitting in a chair under a striped umbrella. Nearby, a child is building a sandcastle and seems to be having fun. In the distance, there are two sailboats on the sea. It looks like a summer vacation, and the atmosphere is very peaceful and cheerful.

### `picture-garden.png` 정원 가꾸기

- 장면: 장소: 집 앞 정원 / 중심 인물: 물뿌리개로 꽃에 물을 주는 여자, 무릎 꿇고 꽃을 심는 남자 / 주변: 외바퀴 손수레, 뒤의 집과 울타리 / 느낌: 함께 가꾸는 즐거움
- 영어 설명: This picture was taken in a garden. A woman is watering some flowers with a watering can. A man is kneeling on the ground and planting flowers. There is a wheelbarrow near them, and I can see a house and a fence in the background. They look like they are enjoying gardening together on a nice day.

### `picture-clothing-store.png` 옷 가게

- 장면: 장소: 옷 가게 / 중심 인물: 거울 앞에서 셔츠를 대 보는 손님 / 주변: 탁자에서 옷을 개는 점원, 옷걸이 행거, 조명 / 느낌: 차분한 쇼핑
- 영어 설명: This is inside a clothing store. A customer is standing in front of a mirror and holding a shirt up to see if it looks good. A clerk is folding clothes on a table. I can also see a clothing rack with hangers and some lights. The store seems neat, and the customer can probably shop comfortably.

### `picture-hair-salon.png` 미용실

- 장면: 장소: 미용실 / 중심 인물: 가위와 빗을 들고 손님의 머리를 자르는 미용사 / 주변: 거울, 병과 드라이어가 놓인 선반, 소파에서 책을 읽으며 기다리는 사람 / 느낌: 차분하고 편안함
- 영어 설명: Here we have a scene at a hair salon. A hairdresser in a green top and a dark apron is cutting a customer's hair with scissors and a comb. The customer is sitting in front of a mirror with a white cape on. To the right, another person is reading a book on a blue sofa, probably waiting for a turn. Some bits of hair are lying on the floor.

### `picture-laundromat.png` 빨래방

- 장면: 장소: 빨래방 / 중심 인물: 무릎을 꿇고 세탁기에 옷을 넣는 남자, 빨래 바구니를 든 여자 / 주변: 줄지어 선 세탁기, 세제 통, 벽시계 / 느낌: 평범한 집안일
- 영어 설명: What I see here is a laundromat. A man in a green shirt is kneeling on the floor and putting a red piece of clothing into a washing machine. On the right, a woman wearing a yellow top is holding a laundry basket full of clothes. Above the row of machines, there is a clock on the wall. My guess is that they are taking care of their weekly chores.

### `picture-platform.png` 기차 승강장

- 장면: 장소: 기차 승강장 / 중심 인물: 여행 가방을 끌고 걷는 여자 / 주변: 문이 열린 기차, 벤치에서 신문을 읽는 남자, 시계와 화살표 표지판 / 느낌: 곧 떠나는 여행길
- 영어 설명: The photo was taken on a train platform. The first thing I notice is a woman in a purple top who is pulling a green suitcase. Right behind her, a train is waiting with its door open. Meanwhile, a man is sitting on a bench and reading a newspaper. There are also a clock and an arrow sign. Perhaps the woman is about to get on the train.

### `picture-museum.png` 미술관 관람

- 장면: 장소: 미술관 / 중심 인물: 큰 그림을 가리키는 안내원 / 주변: 뒤돌아 선 관람객 두 명, 빨간 차단줄, 진열장의 항아리 / 느낌: 흥미롭게 설명을 듣는 분위기
- 영어 설명: I think this is an art museum. A guide with long hair is pointing at a large painting of mountains and explaining something. Two visitors are standing with their backs to the camera, and they seem to be listening to her. A red rope barrier is set up below the painting, while an orange vase is displayed in a glass case on the right. Everyone appears quite interested.

### `picture-bike-shop.png` 자전거 수리점

- 장면: 장소: 자전거 수리점 / 중심 인물: 무릎을 꿇고 뒷바퀴를 고치는 정비사 / 주변: 헬멧을 든 손님, 벽의 공구, 걸린 타이어, 공구함 / 느낌: 수리가 끝나기를 기다림
- 영어 설명: This image shows a bike repair shop. In the center, a mechanic wearing a cap and an apron is kneeling and fixing the back wheel of a red bicycle. A customer in a yellow top is standing nearby, holding a helmet. Various tools are hanging on the wall, and two tires hang from the ceiling. I suppose she is waiting until the repair is finished so she can ride home.

### `picture-harbor.png` 항구

- 장면: 장소: 항구의 부두 / 중심 인물: 밧줄을 당기는 남자, 생선 상자를 나르는 남자 / 주변: 배, 등대, 갈매기 / 느낌: 바쁘게 일하는 분위기
- 영어 설명: This picture was probably taken at a harbor. On the dock, a man in a blue cap and an orange vest is pulling a rope that is connected to a boat. Next to him, another man is carrying a box of fish. Out on the water, there is a small sailboat, and a lighthouse stands in the distance. It must be a busy working day for these people.

### `picture-flower-shop.png` 꽃집

- 장면: 장소: 꽃집 / 중심 인물: 꽃다발에 리본을 묶는 점원 / 주변: 꽃을 고르는 손님, 꽃 양동이들, 걸린 화분, 창문 / 느낌: 화사하고 향기로운 분위기
- 영어 설명: In this photo, I can see the inside of a flower shop. A florist wearing a green apron is tying a red ribbon around a bouquet at a wooden table. A customer is looking at the flowers in the buckets and pointing toward them. Several plants are hanging from above, and there is a wide window as well. The shop looks bright, so it probably smells wonderful.

### `picture-street-music.png` 거리 공연

- 장면: 장소: 도심의 길거리 / 중심 인물: 상자에 앉아 기타를 치는 남자 / 주변: 구경하는 어른 두 명과 아이, 동전이 든 기타 케이스, 건물과 나무 / 느낌: 흥겹고 즐거운 분위기
- 영어 설명: This is an outdoor performance on a city street. A musician is sitting on a box and playing the guitar. In front of him, an open case holds a few coins. Three people, including a child, have stopped to watch him. Behind them, I can see some colorful buildings, a street lamp, and a tree. Judging from their smiles, the audience is really enjoying the music.

### `picture-pharmacy.png` 약국

- 장면: 장소: 약국 / 중심 인물: 약병을 들어 보이는 약사 / 주변: 지팡이를 짚은 노인, 약이 진열된 선반, 초록 십자 표시, 의자 / 느낌: 친절한 상담
- 영어 설명: The setting is a pharmacy. Behind the counter, a pharmacist in a white coat is holding up a bottle of medicine. An elderly man with gray hair is leaning on a cane and facing her, so she may be explaining how to take it. The shelves are filled with bottles and boxes. I can also spot a green cross on the wall and an empty chair.

### `picture-bookstore.png` 서점

- 장면: 장소: 서점 / 중심 인물: 책 더미를 나르는 점원, 책을 펼쳐 읽는 손님 / 주변: 큰 책장, 책이 쌓인 진열 탁자, 창문 / 느낌: 조용하지만 분주함
- 영어 설명: We are looking at a bookstore. On the left, a woman in a red sweater is reading an open book in front of a tall bookshelf. On the other side, an employee is carrying a stack of books in both arms. Between them, there is a table with several small piles on it. I imagine he is arranging new arrivals while she decides what to buy.

### `picture-gym.png` 체육관

- 장면: 장소: 실내 체육관 / 중심 인물: 러닝머신에서 걷는 빨간 상의의 여자와 아령을 드는 파란 상의의 남자 / 주변: 아령 거치대, 운동용 공, 물병, 큰 창문과 시계 / 느낌: 건강하고 활기찬 분위기
- 영어 설명: The scene is set in a gym. On the left, a woman in a red top is walking on a treadmill. Next to her, a man wearing a blue shirt is lifting a dumbbell in each hand. On the far right, there is a rack with more dumbbells, and I can also see an exercise ball and a water bottle. Both of them seem motivated to stay in shape.

### `picture-farm.png` 농장

- 장면: 장소: 시골 농장 / 중심 인물: 채소 바구니를 든 남자와 무릎을 꿇고 당근을 뽑는 여자 / 주변: 빨간 헛간, 울타리 뒤의 소, 닭 / 느낌: 수확으로 바쁜 하루
- 영어 설명: Here we can see a farm on a clear day. In the foreground, a man in a yellow cap is holding a basket full of vegetables. Beside him, a woman is kneeling on the ground and pulling out a carrot. Behind them, there is a cow standing by a wooden fence, as well as a big red barn. A chicken is wandering around, too. It looks like harvest time.

### `picture-copy-room.png` 복사기 앞

- 장면: 장소: 사무실 / 중심 인물: 서류 한 장을 들고 복사기 버튼을 누르는 여자 / 주변: 상자를 나르는 남자, 바인더가 꽂힌 선반, 벽시계, 바닥의 상자 / 느낌: 바쁜 업무 시간
- 영어 설명: This photo was taken in an office. A woman in a green top is pressing a button on a copy machine while holding a sheet of paper. On the right side, a man is carrying a cardboard box in both hands. I can also see some binders on the shelves, a clock on the wall, and more boxes on the floor. Everyone appears to be quite busy with work.

### `picture-playground.png` 놀이터

- 장면: 장소: 야외 놀이터 / 중심 인물: 그네를 타는 아이를 뒤에서 밀어 주는 빨간 상의의 여자 / 주변: 미끄럼틀에서 두 팔을 든 아이, 나무, 양동이와 모래 / 느낌: 즐겁고 신나는 시간
- 영어 설명: What I see here is an outdoor playground. A woman in a red top is pushing a child on a swing from behind. The child is wearing a yellow shirt. On the other side, another kid is coming down a red slide with both arms raised. There is also a small bucket on the sand and a tree in the background. The children must be having a great time.

### `picture-picnic.png` 소풍

- 장면: 장소: 공원 잔디밭 / 중심 인물: 컵을 든 노란 상의의 여자와 음료를 따라 주는 초록 상의의 남자 / 주변: 빨강과 흰색 줄무늬 돗자리, 바구니, 샌드위치, 나무 / 느낌: 여유로운 휴일
- 영어 설명: This is an image of two people having a picnic in a park. A man in a green shirt is kneeling and pouring a drink into a cup. The woman holding the cup is wearing a yellow top. They are on a red and white striped blanket, with a basket and some sandwiches nearby. Judging from the clear sky, it is probably a perfect day to relax outdoors.

### `picture-moving-day.png` 이삿날

- 장면: 장소: 집 앞 길가 / 중심 인물: 상자를 들고 트럭으로 가는 주황색 상의의 남자 / 주변: 무릎을 꿇고 상자에 테이프를 붙이는 여자, 소파, 스탠드, 트럭 안의 상자들 / 느낌: 분주한 이삿날
- 영어 설명: It looks like someone is moving out today. A man in an orange shirt is carrying a box toward a moving truck, which already has several boxes inside. On the left, a woman is kneeling down and sealing another box with tape. Between the house and the truck, there is a sofa and a lamp waiting to be loaded. They probably have a long day ahead.

### `picture-painting.png` 벽 칠하기

- 장면: 장소: 방 안 / 중심 인물: 긴 롤러로 벽을 노랗게 칠하는 여자 / 주변: 사다리에 올라 붓을 든 남자, 페인트 통과 트레이, 천으로 덮은 가구, 창문 / 느낌: 집을 새로 꾸미는 중
- 영어 설명: In this picture, two people are painting a room yellow. A woman in a green top is using a long paint roller with both hands. Meanwhile, a man is standing on a wooden ladder and reaching up with a brush. On the floor, there are some paint cans and a tray, and the furniture is covered with a white sheet. I guess they are redecorating their home.

### `picture-restaurant.png` 식당

- 장면: 장소: 식당 안 / 중심 인물: 음식 접시를 들고 오는 종업원 / 주변: 마주 앉은 두 손님, 붉은 식탁보와 잔, 천장 조명, 창문과 그림, 화분 / 느낌: 느긋한 식사 시간
- 영어 설명: This picture shows people dining at a restaurant. In the center, a waiter wearing a black apron is bringing a dish to the table. Two customers are sitting across from each other, a woman on the left and a man on the right. The table has a red tablecloth with glasses and plates on it. Some lamps are hanging from the ceiling, which creates a cozy atmosphere.

### `picture-camping.png` 캠핑

- 장면: 장소: 산이 보이는 야영지 / 중심 인물: 통나무에 앉아 모닥불에 마시멜로를 굽는 파란 상의의 남자 / 주변: 장작을 안고 오는 여자, 주황색 텐트, 랜턴, 배낭, 산과 나무 / 느낌: 한가한 야외 여행
- 영어 설명: These people are enjoying a camping trip near some mountains. A man in a blue shirt is sitting on a log and roasting a marshmallow over a campfire. Coming from the right, a woman is carrying an armful of firewood. Behind the man, an orange tent has been set up, and there is a backpack on the grass. It must be nice to get away from the city.

### `picture-snow-day.png` 눈 치우기

- 장면: 장소: 눈이 내리는 집 앞 / 중심 인물: 삽으로 눈을 치우는 빨간 상의의 여자 / 주변: 눈사람을 만드는 아이, 눈이 쌓인 파란 차와 집 지붕 / 느낌: 춥지만 즐거운 겨울날
- 영어 설명: It is a snowy winter day in front of a house. A woman wearing a green hat is clearing the snow with a shovel. To the right, a child in a yellow jacket is building a snowman, which has a carrot nose and a black hat. In the background, a blue car and the roof of the house are covered with snow. It looks freezing, but the child seems excited.

### `guide-post-office.png` 우체국 창구

- 장면: 사진: 우체국 안. 가운데 창구에서 파란 셔츠를 입은 직원이 저울에 상자를 올린다. 손님 여자는 카드를 꺼낸다. 뒤에는 상자가 쌓인 선반, 오른쪽에는 줄을 선 남자 두 명이 있다.
- 영어 설명: This picture was taken at a post office. In the middle of the picture, a clerk in a blue shirt is putting a box on a scale. Across the counter, a woman is taking a card out of her wallet, probably to pay for the package. In the background, many boxes are stacked on the shelves. On the right side, two men are waiting in line. Overall, it seems to be a busy day.

### `guide-bike-repair.png` 자전거 수리점

- 장면: 사진: 작은 가게. 앞쪽에 앞치마를 두른 남자가 무릎을 꿇고 자전거 바퀴를 고친다. 옆에 공구함이 열려 있다. 뒤 벽에는 타이어가 걸려 있고, 왼쪽에는 헬멧을 든 여자가 서서 지켜본다.
- 영어 설명: This looks like a bicycle repair shop. In the foreground, a man wearing an apron is kneeling on the floor and fixing a wheel. Next to him, there is an open toolbox. On the left side, a woman is holding a helmet and watching him carefully, so the bike is probably hers. Behind them, some tires are hanging on the wall. It looks like she is waiting for him to finish.

### `guide-music-store.png` 악기 상점

- 장면: 사진: 악기 가게. 가운데에서 노란 스웨터를 입은 여자아이가 의자에 앉아 기타를 쳐 보고 있다. 옆에는 직원이 몸을 숙여 손가락 위치를 알려 준다. 벽에는 기타가 줄지어 걸려 있고 오른쪽 앞에는 피아노가 있다.
- 영어 설명: This picture was taken in a music store. In the center, a girl in a yellow sweater is sitting on a stool and trying out a guitar. Beside her, a staff member is bending over to show her where to put her fingers. Along the wall, several guitars are hanging in a row. On the right, I can see a black piano. Overall, she looks very focused. Since someone is showing her what to do, she may be a beginner.
