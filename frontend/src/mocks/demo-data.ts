// ДЕМО-ДАННЫЕ. Все люди, питомцы, клиники и рекламодатели вымышлены
// и нужны только для наглядности интерфейса.
// Посты, комментарии и профили уже приходят с сервера (backend/database/seeders/data/demo.json).
// Остальное переедет туда же по мере появления API; тогда этот файл удаляется.

import type {
  CityKey,
  DemoAd,
  DemoClinic,
  DemoEvent,
  DemoGroup,
  DemoOwner,
  DemoStat,
  L,
} from '@/types/demo'

export const demoStats: DemoStat[] = [
  { key: 'owners', value: 8640 },
  { key: 'pets', value: 11920 },
  { key: 'clinics', value: 96 },
  { key: 'postsWeek', value: 1315 },
]

export const demoCities: Record<CityKey, L> = {
  yerevan: { hy: 'Երևան', ru: 'Ереван', en: 'Yerevan' },
  gyumri: { hy: 'Գյումրի', ru: 'Гюмри', en: 'Gyumri' },
  vanadzor: { hy: 'Վանաձոր', ru: 'Ванадзор', en: 'Vanadzor' },
  abovyan: { hy: 'Աբովյան', ru: 'Абовян', en: 'Abovyan' },
}

export const demoGroups: DemoGroup[] = [
  {
    id: 1,
    category: 'dogs',
    name: { hy: 'Երևանի շնասերներ', ru: 'Собачники Еревана', en: 'Yerevan dog owners' },
    emoji: '🐶',
    members: 2140,
  },
  {
    id: 2,
    category: 'cats',
    name: { hy: 'Կատուներ և ձագեր', ru: 'Кошки и котята', en: 'Cats and kittens' },
    emoji: '🐱',
    members: 1876,
  },
  {
    id: 3,
    category: 'dogs',
    name: { hy: 'Հայաստանի գամփռները', ru: 'Гампры Армении', en: 'Gamprs of Armenia' },
    emoji: '🐕',
    members: 642,
  },
  {
    id: 4,
    category: 'birds',
    name: { hy: 'Թութակներ և թռչուններ', ru: 'Попугаи и птицы', en: 'Parrots and birds' },
    emoji: '🦜',
    members: 318,
  },
  {
    id: 5,
    category: 'fish',
    name: { hy: 'Ակվարիումասերներ', ru: 'Аквариумисты', en: 'Aquarium keepers' },
    emoji: '🐠',
    members: 204,
  },
  {
    id: 6,
    category: 'all',
    name: { hy: 'Հարցեր անասնաբույժին', ru: 'Вопросы ветеринару', en: 'Ask a vet' },
    emoji: '🩺',
    members: 1530,
  },
  {
    id: 7,
    category: 'all',
    name: { hy: 'Գյումրի. կենդանիներ', ru: 'Гюмри: питомцы', en: 'Gyumri pets' },
    emoji: '🏔️',
    members: 411,
  },
  {
    id: 8,
    category: 'rodents',
    name: {
      hy: 'Համստերներ, ճագարներ, ծովախոզուկներ',
      ru: 'Хомяки, кролики, морские свинки',
      en: 'Hamsters, rabbits, guinea pigs',
    },
    emoji: '🐹',
    members: 276,
  },
  {
    id: 9,
    category: 'reptiles',
    name: { hy: 'Կրիաներ և մողեսներ', ru: 'Черепахи и ящерицы', en: 'Turtles and lizards' },
    emoji: '🐢',
    members: 143,
  },
  {
    id: 10,
    category: 'other',
    name: { hy: 'Ձիեր և ագարակի կենդանիներ', ru: 'Лошади и фермерские животные', en: 'Horses and farm animals' },
    emoji: '🐴',
    members: 189,
  },
]

export const demoOwners: DemoOwner[] = [
  {
    id: 1,
    username: 'narek-vardanyan',
    category: 'dogs',
    name: { hy: 'Նարեկ', ru: 'Нарек', en: 'Narek' },
    initials: { hy: 'Ն', ru: 'Н', en: 'N' },
    petEmoji: '🐕‍🦺',
    pet: { hy: 'Ռեքս, հովվաշուն', ru: 'Рекс, овчарка', en: 'Rex, shepherd' },
    district: { hy: 'Արաբկիր · 600 մ', ru: 'Арабкир · 600 м', en: 'Arabkir · 600 m' },
    interest: {
      hy: 'Փնտրում է ընկերակից զբոսանքների համար',
      ru: 'Ищет компанию для прогулок',
      en: 'Looking for walking buddies',
    },
  },
  {
    id: 2,
    username: 'mariam-grigoryan',
    category: 'cats',
    name: { hy: 'Մարիամ', ru: 'Мариам', en: 'Mariam' },
    initials: { hy: 'Մ', ru: 'М', en: 'M' },
    petEmoji: '🐈',
    pet: { hy: 'Նուրի, կատու', ru: 'Нури, кошка', en: 'Nuri, cat' },
    district: { hy: 'Կենտրոն · 1,2 կմ', ru: 'Кентрон · 1,2 км', en: 'Kentron · 1.2 km' },
    interest: {
      hy: 'Խնամքի փորձի փոխանակում',
      ru: 'Обмен опытом по уходу',
      en: 'Swapping care tips',
    },
  },
  {
    id: 3,
    username: 'davit-hovhannisyan',
    category: 'dogs',
    name: { hy: 'Դավիթ', ru: 'Давид', en: 'Davit' },
    initials: { hy: 'Դ', ru: 'Д', en: 'D' },
    petEmoji: '🐩',
    pet: { hy: 'Չարլի, պուդել', ru: 'Чарли, пудель', en: 'Charlie, poodle' },
    district: { hy: 'Դավթաշեն · 2 կմ', ru: 'Давташен · 2 км', en: 'Davtashen · 2 km' },
    interest: {
      hy: 'Համատեղ մարզումներ',
      ru: 'Совместные тренировки',
      en: 'Training together',
    },
  },
  {
    id: 4,
    username: 'sona-avetisyan',
    category: 'rodents',
    name: { hy: 'Սոնա', ru: 'Сона', en: 'Sona' },
    initials: { hy: 'Ս', ru: 'С', en: 'S' },
    petEmoji: '🐇',
    pet: { hy: 'Պուշոկ, ճագար', ru: 'Пушок, кролик', en: 'Pushok, rabbit' },
    district: { hy: 'Աջափնյակ · 3 կմ', ru: 'Ачапняк · 3 км', en: 'Ajapnyak · 3 km' },
    interest: {
      hy: 'Ուզում է ծանոթանալ ճագարների տերերի հետ',
      ru: 'Хочет познакомиться с владельцами кроликов',
      en: 'Wants to meet other rabbit owners',
    },
  },
]

export const demoEvents: DemoEvent[] = [
  {
    id: 1,
    category: 'dogs',
    day: '27',
    month: { hy: 'դեկ', ru: 'дек', en: 'Dec' },
    title: {
      hy: 'Փոքր ցեղատեսակների զբոսանք',
      ru: 'Прогулка маленьких пород',
      en: 'Small breeds walk',
    },
    place: {
      hy: 'Երևան, Հաղթանակի զբոսայգի',
      ru: 'Ереван, парк Ахтанак',
      en: 'Yerevan, Victory Park',
    },
    going: 14,
  },
  {
    id: 2,
    category: 'all',
    day: '3',
    month: { hy: 'հնվ', ru: 'янв', en: 'Jan' },
    title: {
      hy: 'Անասնաբույժի դասախոսություն. ձմեռային խնամք',
      ru: 'Лекция ветеринара: зимний уход',
      en: 'Vet talk: winter care',
    },
    place: { hy: 'Առցանց', ru: 'Онлайн', en: 'Online' },
    going: 86,
  },
  {
    id: 3,
    category: 'dogs',
    day: '10',
    month: { hy: 'հնվ', ru: 'янв', en: 'Jan' },
    title: {
      hy: 'Գամփռների տերերի հանդիպում',
      ru: 'Встреча владельцев гампров',
      en: 'Gampr owners meetup',
    },
    place: {
      hy: 'Գյումրի, Կենտրոնական այգի',
      ru: 'Гюмри, Центральный парк',
      en: 'Gyumri, Central Park',
    },
    going: 22,
  },
]

const service = {
  surgery: { hy: 'Վիրաբուժություն', ru: 'Хирургия', en: 'Surgery' },
  ultrasound: { hy: 'ՈՒՁՀ', ru: 'УЗИ', en: 'Ultrasound' },
  inpatient: { hy: 'Ստացիոնար', ru: 'Стационар', en: 'Inpatient care' },
  vaccination: { hy: 'Պատվաստում', ru: 'Вакцинация', en: 'Vaccination' },
  dentistry: { hy: 'Ատամնաբուժություն', ru: 'Стоматология', en: 'Dentistry' },
  labTests: { hy: 'Անալիզներ', ru: 'Анализы', en: 'Lab tests' },
  therapy: { hy: 'Թերապիա', ru: 'Терапия', en: 'General practice' },
  microchip: { hy: 'Չիպավորում', ru: 'Чипирование', en: 'Microchipping' },
  grooming: { hy: 'Գրումինգ', ru: 'Груминг', en: 'Grooming' },
  homeVisit: { hy: 'Տնային այց', ru: 'Выезд на дом', en: 'Home visits' },
  xray: { hy: 'Ռենտգեն', ru: 'Рентген', en: 'X-ray' },
  exotic: { hy: 'Էկզոտիկ կենդանիներ', ru: 'Экзотические животные', en: 'Exotic pets' },
} satisfies Record<string, L>

export const demoClinics: DemoClinic[] = [
  {
    id: 1,
    name: { hy: '«Այբոլիտ» անասնաբուժարան', ru: 'Ветклиника «Айболит»', en: 'Aybolit Vet Clinic' },
    city: 'yerevan',
    address: { hy: 'Կոմիտասի պող., 15', ru: 'ул. Комитаса, 15', en: '15 Komitas Ave.' },
    rating: 4.9,
    reviews: 214,
    hours: { hy: 'Շուրջօրյա', ru: 'Круглосуточно', en: '24/7' },
    openNow: true,
    services: [service.surgery, service.ultrasound, service.inpatient],
    animals: ['dogs', 'cats', 'rodents'],
    sponsored: true,
  },
  {
    id: 2,
    name: { hy: '«Արարատ» վետկենտրոն', ru: 'ВетЦентр «Арарат»', en: 'Ararat Vet Centre' },
    city: 'yerevan',
    address: { hy: 'Մաշտոցի պող., 42', ru: 'пр. Маштоца, 42', en: '42 Mashtots Ave.' },
    rating: 4.8,
    reviews: 167,
    hours: { hy: '09:00–21:00', ru: '09:00–21:00', en: '09:00–21:00' },
    openNow: true,
    services: [service.vaccination, service.dentistry, service.labTests],
    animals: ['dogs', 'cats'],
    sponsored: false,
  },
  {
    id: 3,
    name: { hy: '«Դոկտոր Թաթիկ» կլինիկա', ru: 'Клиника «Доктор Лапа»', en: 'Doctor Paw Clinic' },
    city: 'yerevan',
    address: { hy: 'Դավիթ Անհաղթի փ., 8', ru: 'ул. Давида Анахта, 8', en: '8 Davit Anhaght St.' },
    rating: 4.7,
    reviews: 98,
    hours: { hy: '10:00–20:00', ru: '10:00–20:00', en: '10:00–20:00' },
    openNow: false,
    services: [service.therapy, service.microchip, service.grooming],
    animals: ['dogs', 'cats', 'birds'],
    sponsored: false,
  },
  {
    id: 4,
    name: { hy: '«Շիրակ» անասնաբուժարան', ru: 'Ветклиника «Ширак»', en: 'Shirak Vet Clinic' },
    city: 'gyumri',
    address: { hy: 'Աբովյան փ., 120', ru: 'ул. Абовяна, 120', en: '120 Abovyan St.' },
    rating: 4.8,
    reviews: 76,
    hours: { hy: '09:00–19:00', ru: '09:00–19:00', en: '09:00–19:00' },
    openNow: true,
    services: [service.therapy, service.vaccination, service.homeVisit],
    animals: ['dogs', 'cats', 'other'],
    sponsored: false,
  },
  {
    id: 5,
    name: {
      hy: '«Լոռի» անասնաբուժական կաբինետ',
      ru: 'Ветеринарный кабинет «Лори»',
      en: 'Lori Veterinary Office',
    },
    city: 'vanadzor',
    address: { hy: 'Տիգրան Մեծի պող., 28', ru: 'ул. Тиграна Меца, 28', en: '28 Tigran Mets Ave.' },
    rating: 4.6,
    reviews: 54,
    hours: { hy: '10:00–18:00', ru: '10:00–18:00', en: '10:00–18:00' },
    openNow: false,
    services: [service.therapy, service.vaccination],
    animals: ['dogs', 'cats'],
    sponsored: false,
  },
  {
    id: 6,
    name: { hy: '«Զոոմեդ» կլինիկա', ru: 'Клиника «Зоомед»', en: 'Zoomed Clinic' },
    city: 'abovyan',
    address: { hy: 'Սևանի փ., 7', ru: 'ул. Севана, 7', en: '7 Sevan St.' },
    rating: 4.7,
    reviews: 61,
    hours: { hy: '09:00–20:00', ru: '09:00–20:00', en: '09:00–20:00' },
    openNow: true,
    services: [service.xray, service.surgery, service.exotic],
    animals: ['birds', 'rodents', 'fish', 'reptiles', 'cats', 'dogs'],
    sponsored: false,
  },
]

export const demoAds = {
  sidebar: {
    id: 1,
    advertiser: {
      hy: '«Չորս թաթ» կենդանիների խանութ',
      ru: 'Зоомагазин «Четыре лапы»',
      en: 'Four Paws Pet Shop',
    },
    emoji: '🛍️',
    title: { hy: 'Կերեր՝ 20% զեղչով', ru: 'Корма со скидкой 20%', en: '20% off pet food' },
    text: {
      hy: 'Մինչև դեկտեմբերի 31-ը՝ բոլոր չոր կերերի համար։ Առաքում Երևանում 2 ժամում։',
      ru: 'До 31 декабря на все сухие корма. Доставка по Еревану за 2 часа.',
      en: 'On all dry food until 31 December. Delivery across Yerevan in 2 hours.',
    },
    cta: { hy: 'Դեպի խանութ', ru: 'В магазин', en: 'Shop now' },
    tint: 'from-amber-100 to-orange-200',
  },
  feed: {
    id: 2,
    advertiser: {
      hy: '«Փափկամազ» գրումինգ սրահ',
      ru: 'Груминг-салон «Пушистый»',
      en: 'Fluffy Grooming Salon',
    },
    emoji: '✂️',
    title: {
      hy: 'Ամանորյա սանրվածք ձեր կենդանու համար',
      ru: 'Новогодняя стрижка для вашего питомца',
      en: 'A New Year haircut for your pet',
    },
    text: {
      hy: '«Սանրվածք + լոգանք + ճանկեր» փաթեթը՝ 6 000 դրամից։ Առցանց գրանցում։',
      ru: 'Комплекс «стрижка + купание + когти» от 6 000 драм. Запись онлайн.',
      en: 'Haircut + bath + nails package from 6,000 AMD. Book online.',
    },
    cta: { hy: 'Գրանցվել', ru: 'Записаться', en: 'Book now' },
    tint: 'from-pink-100 to-rose-200',
  },
  banner: {
    id: 3,
    advertiser: {
      hy: '«Փեթ+» ապահովագրություն',
      ru: 'Страхование «Питомец+»',
      en: 'Pet+ Insurance',
    },
    emoji: '🛡️',
    title: {
      hy: 'Կենդանու ապահովագրություն՝ ամսական 2 500 դրամից',
      ru: 'Страховка для питомца от 2 500 драм в месяц',
      en: 'Pet insurance from 2,500 AMD a month',
    },
    text: {
      hy: 'Ներառում է ընդունելությունները, անալիզները և վիրահատությունները գործընկեր կլինիկաներում։',
      ru: 'Покрывает приёмы, анализы и операции в клиниках-партнёрах.',
      en: 'Covers visits, lab tests and surgery at partner clinics.',
    },
    cta: { hy: 'Իմանալ ավելին', ru: 'Узнать больше', en: 'Learn more' },
    tint: 'from-sky-100 to-indigo-200',
  },
} satisfies Record<string, DemoAd>
