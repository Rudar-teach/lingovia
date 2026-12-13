"""Starter courses. Each lesson has a concrete task and five graded exercises."""

import json
import random

# Native label, locale, and flag use stable course IDs alongside the original Italian course.
COURSES = {
    1: ("Italian", "Italiano", "it", "it"),
    2: ("English", "American English", "en-US", "us"),
    3: ("Spanish", "Español", "es", "es"),
    4: ("French", "Français", "fr", "fr"),
    5: ("British English", "English · UK", "en-GB", "gb"),
    6: ("Korean", "한국어", "ko", "kr"),
    7: ("Japanese", "日本語", "ja", "jp"),
}

# Each row supplies a goal, a phrase and meaning, three pairs, a cloze and
# a short production prompt. English tracks practise expressions in context.
STARTERS = {
    2: [
        (
            "Introduce yourself",
            "Nice to meet you.",
            "A friendly first greeting",
            [("Hi", "Hello"), ("Pal", "Friend"), ("Name", "What someone is called")],
            "Nice to ___ you.",
            "meet",
            "Complete the greeting: “Hello, my ___ is Sam.”",
            ["name"],
        ),
        (
            "Order a drink",
            "Can I get a coffee?",
            "I would like a coffee",
            [("Cup", "Drinking container"), ("Iced", "Served cold"), ("Small", "Little in size")],
            "Can I ___ a coffee?",
            "get",
            "Write the opposite of “hot”.",
            ["cold"],
        ),
        (
            "Ask for directions",
            "Where is the subway?",
            "Asking where the underground train is",
            [
                ("Block", "Section of a street"),
                ("Left", "Opposite of right"),
                ("Subway", "Underground train"),
            ],
            "Turn ___ at the corner. (opposite of right)",
            "left",
            "Write the American word for an underground city train.",
            ["subway"],
        ),
        (
            "Ask the price",
            "How much is this?",
            "Asking what something costs",
            [("Cash", "Paper money"), ("Card", "Bank payment card"), ("Receipt", "Payment slip")],
            "How ___ does this cost?",
            "much",
            "Write the word for the paper slip you get after paying.",
            ["receipt"],
        ),
    ],
    3: [
        (
            "Greet someone",
            "Buenos días",
            "Good morning",
            [("Hola", "Hello"), ("Gracias", "Thanks"), ("Adiós", "Goodbye")],
            "Buenos ___ (good morning).",
            "días",
            "Say “hello” in Spanish.",
            ["hola"],
        ),
        (
            "Order in a café",
            "Un café, por favor",
            "A coffee please",
            [("Agua", "Water"), ("Leche", "Milk"), ("Té", "Tea")],
            "Un café, por ___.",
            "favor",
            "Write “water” in Spanish.",
            ["agua"],
        ),
        (
            "Find the station",
            "¿Dónde está la estación?",
            "Where is the station",
            [("Calle", "Street"), ("Derecha", "Right"), ("Izquierda", "Left")],
            "¿Dónde está la ___? (station)",
            "estación",
            "Write “street” in Spanish.",
            ["calle"],
        ),
        (
            "Say thank you",
            "Muchas gracias",
            "Thank you very much",
            [("Perdón", "Excuse me"), ("De nada", "You're welcome"), ("Sí", "Yes")],
            "Muchas ___! (thanks)",
            "gracias",
            "Write “yes” in Spanish.",
            ["sí", "si"],
        ),
    ],
    4: [
        (
            "Meet a new friend",
            "Bonsoir",
            "Good evening",
            [("Bonjour", "Hello"), ("Merci", "Thanks"), ("Au revoir", "Goodbye")],
            "Bon___ ! (good evening)",
            "soir",
            "Say “thank you” in French.",
            ["merci"],
        ),
        (
            "Order at a bakery",
            "Une baguette, s’il vous plaît",
            "A baguette please",
            [("Pain", "Bread"), ("Lait", "Milk"), ("Beurre", "Butter")],
            "Une ___, s’il vous plaît. (baguette)",
            "baguette",
            "Write “bread” in French.",
            ["pain", "le pain", "du pain"],
        ),
        (
            "Buy a train ticket",
            "Un billet pour Paris",
            "A ticket to Paris",
            [("Gare", "Station"), ("Train", "Train"), ("Billet", "Ticket")],
            "Un ___ pour Paris. (ticket)",
            "billet",
            "Write the French word for a train station.",
            ["gare"],
        ),
        (
            "Introduce yourself",
            "Je m’appelle Léa",
            "My name is Lea",
            [("Oui", "Yes"), ("Non", "No"), ("Salut", "Hi")],
            "Je m’___ Léa. (name)",
            "appelle",
            "Write “yes” in French.",
            ["oui"],
        ),
    ],
    5: [
        (
            "Use everyday UK greetings",
            "Cheers!",
            "An informal way to say thanks",
            [("Mate", "Friend"), ("Brilliant", "Excellent"), ("Ta", "Thanks")],
            "Thanks, ___! (friend)",
            "mate",
            "Write the two-letter informal British word for thanks.",
            ["ta"],
        ),
        (
            "Order a takeaway",
            "A tea to take away, please.",
            "I want my tea to go",
            [
                ("Biscuit", "Cookie"),
                ("Chips", "Thick-cut fries"),
                ("Takeaway", "Food bought to eat elsewhere"),
            ],
            "A tea to take ___, please.",
            "away",
            "Write the usual British word for a cookie.",
            ["biscuit"],
        ),
        (
            "Travel on the Tube",
            "A return to Oxford, please.",
            "A ticket there and back",
            [
                ("Single", "One-way ticket"),
                ("Return", "Round-trip ticket"),
                ("Tube", "London Underground"),
            ],
            "Mind the ___ between the train and the platform.",
            "gap",
            "What is the common nickname for the London Underground?",
            ["tube", "the tube"],
        ),
        (
            "Make polite small talk",
            "Lovely weather today, isn’t it?",
            "Friendly British small talk",
            [("Pardon", "Excuse me"), ("Queue", "Waiting line"), ("Cheers", "Thanks")],
            "Mind joining the ___? (line)",
            "queue",
            "Write the British word for a waiting line.",
            ["queue"],
        ),
    ],
    6: [
        (
            "Greet someone politely",
            "안녕하세요",
            "Hello there",
            [("네", "Yes"), ("아니요", "No"), ("감사합니다", "Thank you")],
            "안녕___ (polite hello).",
            "하세요",
            "Write the polite Korean word for “yes” (romanization accepted).",
            ["네", "ne"],
        ),
        (
            "Ask for water",
            "물 주세요",
            "Water please",
            [("물", "Water"), ("차", "Tea"), ("우유", "Milk")],
            "물 ___ (water, please).",
            "주세요",
            "Write “water” in Korean (romanization accepted).",
            ["물", "mul"],
        ),
        (
            "Find the station",
            "역이 어디예요?",
            "Where is the station",
            [("역", "Station"), ("버스", "Bus"), ("길", "Road")],
            "___이 어디예요? (Where is the station?)",
            "역",
            "Write “bus” in Korean (romanization accepted).",
            ["버스", "beoseu"],
        ),
        (
            "Express thanks",
            "감사합니다",
            "Thank you very much",
            [("죄송합니다", "Sorry"), ("괜찮아요", "It's okay"), ("안녕히 가세요", "Goodbye")],
            "___합니다 (Thank you).",
            "감사",
            "Write “thank you” in Korean (romanization accepted).",
            ["감사합니다", "gamsahamnida", "kamsahamnida"],
        ),
    ],
    7: [
        (
            "Exchange greetings",
            "おはようございます",
            "Good morning",
            [("こんにちは", "Hello"), ("ありがとう", "Thanks"), ("はい", "Yes")],
            "おはよう___ (polite good morning).",
            "ございます",
            "Say “thank you” in Japanese (romaji accepted).",
            ["ありがとう", "arigatou", "arigato", "arigatō"],
        ),
        (
            "Order tea",
            "お茶をください",
            "Tea please",
            [("水", "Water"), ("お茶", "Tea"), ("牛乳", "Milk")],
            "お茶を___ (tea, please).",
            "ください",
            "Write “water” in Japanese (romaji accepted).",
            ["水", "みず", "mizu"],
        ),
        (
            "Ask for directions",
            "駅はどこですか",
            "Where is the station",
            [("駅", "Station"), ("右", "Right"), ("左", "Left")],
            "駅は___ですか (where is the station?).",
            "どこ",
            "Write “station” in Japanese (romaji accepted).",
            ["駅", "えき", "eki"],
        ),
        (
            "Introduce yourself",
            "はじめまして",
            "Nice to meet you",
            [("名前", "Name"), ("私", "I / me"), ("友達", "Friend")],
            "はじめ___ (Nice to meet you).",
            "まして",
            "Write “nice to meet you” in Japanese (romaji accepted).",
            ["はじめまして", "hajimemashite"],
        ),
    ],
}

EXTRA_UNITS = {
    2: [
        (
            "Café & Dining",
            "Order meals, ask for the bill, and share preferences.",
            [
                (
                    "Ask for a table",
                    "A table for two, please.",
                    "Requesting seating for two",
                    [("Menu", "Food list"), ("Table", "Dining seat"), ("Fork", "Eating utensil")],
                    "Could we see the ___, please?",
                    "menu",
                    "Write the word for the list of dishes at a restaurant.",
                    ["menu"],
                ),
                (
                    "Order breakfast",
                    "I’d like scrambled eggs and toast.",
                    "Ordering a morning meal",
                    [("Toast", "Toasted bread"), ("Juice", "Fruit drink"), ("Butter", "Dairy spread")],
                    "Can I have orange ___, please?",
                    "juice",
                    "Write the word for a cold fruit drink.",
                    ["juice"],
                ),
                (
                    "Ask for the bill",
                    "Could we get the check?",
                    "Asking to pay after eating",
                    [("Check", "Restaurant bill"), ("Tip", "Extra thank-you pay"), ("Water", "Drinking water")],
                    "Could we get the ___, please?",
                    "check",
                    "Write the American word for a restaurant bill.",
                    ["check", "bill"],
                ),
                (
                    "Share dietary needs",
                    "Do you have vegetarian options?",
                    "Asking about meat-free dishes",
                    [("Salad", "Fresh greens"), ("Soup", "Hot liquid dish"), ("Bread", "Baked loaf")],
                    "I’ll have the vegetable ___. (hot bowl)",
                    "soup",
                    "Write the word for a bowl of hot broth or vegetables.",
                    ["soup"],
                ),
            ],
        ),
        (
            "Travel & Daily Life",
            "Handle tickets, hotels, time, and polite requests.",
            [
                (
                    "Buy a ticket",
                    "One round-trip ticket, please.",
                    "Buying a return journey",
                    [("Ticket", "Travel pass"), ("Gate", "Boarding exit"), ("Seat", "Place to sit")],
                    "Which ___ does the train leave from?",
                    "gate",
                    "Write the word for the pass needed to ride a train.",
                    ["ticket"],
                ),
                (
                    "Ask the time",
                    "What time does the museum open?",
                    "Checking opening hours",
                    [("Morning", "Early day"), ("Noon", "12:00 PM"), ("Night", "Evening hours")],
                    "The museum opens at ___. (12:00 PM)",
                    "noon",
                    "Write the word for 12:00 in the middle of the day.",
                    ["noon"],
                ),
                (
                    "Check into a hotel",
                    "I have a reservation under Alex.",
                    "Confirming a hotel booking",
                    [("Key", "Door opener"), ("Room", "Place to stay"), ("Lobby", "Hotel entrance")],
                    "Here is your room ___. (door opener)",
                    "key",
                    "Write the word for the entrance area of a hotel.",
                    ["lobby"],
                ),
                (
                    "Ask for help",
                    "Could you speak a bit slower?",
                    "Asking someone to slow down",
                    [("Help", "Assistance"), ("Repeat", "Say again"), ("Understand", "Know the meaning")],
                    "Could you ___ that, please? (say again)",
                    "repeat",
                    "Write the word that means to say something one more time.",
                    ["repeat"],
                ),
            ],
        ),
    ],
    3: [
        (
            "Café & Market",
            "Order food, ask prices, and pay at local shops.",
            [
                (
                    "Ask the price",
                    "¿Cuánto cuesta?",
                    "How much does it cost",
                    [("Euro", "Currency"), ("Caro", "Expensive"), ("Barato", "Cheap")],
                    "¿Cuánto ___ esto? (cost)",
                    "cuesta",
                    "Write “how much” in Spanish.",
                    ["cuánto", "cuanto"],
                ),
                (
                    "Order food",
                    "Quiero una ensalada, por favor.",
                    "I want a salad please",
                    [("Pan", "Bread"), ("Queso", "Cheese"), ("Fruta", "Fruit")],
                    "Quiero pan con ___. (cheese)",
                    "queso",
                    "Write “bread” in Spanish.",
                    ["pan"],
                ),
                (
                    "Ask for the bill",
                    "La cuenta, por favor.",
                    "The bill please",
                    [("Mesa", "Table"), ("Cuenta", "Bill"), ("Carta", "Menu")],
                    "La ___, por favor. (bill)",
                    "cuenta",
                    "Write “table” in Spanish.",
                    ["mesa"],
                ),
                (
                    "Count one to three",
                    "Dos cafés, por favor.",
                    "Two coffees please",
                    [("Uno", "One"), ("Dos", "Two"), ("Tres", "Three")],
                    "___ entradas, por favor. (three)",
                    "tres",
                    "Write “two” in Spanish.",
                    ["dos"],
                ),
            ],
        ),
        (
            "City & Travel",
            "Buy tickets, check in, and navigate around town.",
            [
                (
                    "Buy a ticket",
                    "Un billete de ida a Madrid.",
                    "A one-way ticket to Madrid",
                    [("Tren", "Train"), ("Andén", "Platform"), ("Maleta", "Suitcase")],
                    "El ___ sale a las diez. (train)",
                    "tren",
                    "Write “train” in Spanish.",
                    ["tren"],
                ),
                (
                    "Check into a hotel",
                    "Tengo una reserva.",
                    "I have a reservation",
                    [("Llave", "Key"), ("Habitación", "Room"), ("Hotel", "Hotel")],
                    "Aquí está su ___. (key)",
                    "llave",
                    "Write “room” in Spanish.",
                    ["habitación", "habitacion"],
                ),
                (
                    "Ask the time",
                    "¿Qué hora es?",
                    "What time is it",
                    [("Hoy", "Today"), ("Mañana", "Morning"), ("Tarde", "Afternoon")],
                    "¿Qué ___ es? (time)",
                    "hora",
                    "Write “today” in Spanish.",
                    ["hoy"],
                ),
                (
                    "Ask for help",
                    "¿Puede repetir, por favor?",
                    "Can you repeat please",
                    [("Ayuda", "Help"), ("Despacio", "Slowly"), ("Claro", "Of course")],
                    "Más ___, por favor. (slowly)",
                    "despacio",
                    "Write “help” in Spanish.",
                    ["ayuda"],
                ),
            ],
        ),
    ],
    4: [
        (
            "Café & Market",
            "Order drinks, ask prices, and count in shops.",
            [
                (
                    "Order a coffee",
                    "Un café crème, s’il vous plaît.",
                    "A coffee with cream please",
                    [("Eau", "Water"), ("Thé", "Tea"), ("Café", "Coffee")],
                    "Un ___ s’il vous plaît. (coffee)",
                    "café",
                    "Write “tea” in French.",
                    ["thé", "the"],
                ),
                (
                    "Ask the price",
                    "C’est combien ?",
                    "How much is it",
                    [("Euro", "Euro"), ("Cher", "Expensive"), ("Prix", "Price")],
                    "C’est ___ ? (how much)",
                    "combien",
                    "Write “price” in French.",
                    ["prix"],
                ),
                (
                    "Ask for the bill",
                    "L’addition, s’il vous plaît.",
                    "The check please",
                    [("Table", "Table"), ("Menu", "Menu"), ("Addition", "Bill")],
                    "L’___, s’il vous plaît. (bill)",
                    "addition",
                    "Write “table” in French.",
                    ["table"],
                ),
                (
                    "Count to three",
                    "Deux croissants, merci.",
                    "Two croissants thanks",
                    [("Un", "One"), ("Deux", "Two"), ("Trois", "Three")],
                    "___ baguettes, s’il vous plaît. (three)",
                    "trois",
                    "Write “two” in French.",
                    ["deux"],
                ),
            ],
        ),
        (
            "Around Paris",
            "Ask directions, check into hotels, and ask for help.",
            [
                (
                    "Ask for directions",
                    "Où est le métro ?",
                    "Where is the metro",
                    [("Gauche", "Left"), ("Droite", "Right"), ("Rue", "Street")],
                    "Tournez à ___. (left)",
                    "gauche",
                    "Write “right” (direction) in French.",
                    ["droite"],
                ),
                (
                    "Check into a hotel",
                    "J’ai une réservation.",
                    "I have a booking",
                    [("Clé", "Key"), ("Chambre", "Room"), ("Hôtel", "Hotel")],
                    "Voici votre ___. (key)",
                    "clé",
                    "Write “room” in French.",
                    ["chambre"],
                ),
                (
                    "Tell the time",
                    "Quelle heure est-il ?",
                    "What time is it",
                    [("Matin", "Morning"), ("Soir", "Evening"), ("Aujourd’hui", "Today")],
                    "Quelle ___ est-il ? (hour)",
                    "heure",
                    "Write “morning” in French.",
                    ["matin"],
                ),
                (
                    "Ask for help",
                    "Pouvez-vous répéter ?",
                    "Could you repeat that",
                    [("Aide", "Help"), ("Lentement", "Slowly"), ("Pardon", "Excuse me")],
                    "Parlez plus ___, s’il vous plaît. (slowly)",
                    "lentement",
                    "Write “excuse me” in French.",
                    ["pardon", "excusez-moi"],
                ),
            ],
        ),
    ],
    5: [
        (
            "Pub & High Street",
            "Pay at the till, shop locally, and learn UK food words.",
            [
                (
                    "Pay at the till",
                    "Can I pay by card at the till?",
                    "Paying at the checkout counter",
                    [("Till", "Cash register"), ("Quid", "Pound sterling"), ("Receipt", "Paper slip")],
                    "The total is five ___. (pounds)",
                    "quid",
                    "Write the British word for a checkout counter.",
                    ["till"],
                ),
                (
                    "Ask for the bill",
                    "Could we have the bill, please?",
                    "Asking to pay after dinner",
                    [("Bill", "Restaurant check"), ("Starter", "Appetizer"), ("Pudding", "Dessert")],
                    "Would you like a ___ after dinner? (dessert)",
                    "pudding",
                    "Write the British word for an appetizer.",
                    ["starter"],
                ),
                (
                    "Shop at the chemist",
                    "Where is the nearest chemist?",
                    "Looking for a pharmacy",
                    [("Chemist", "Pharmacy"), ("Plaster", "Adhesive bandage"), ("Lift", "Elevator")],
                    "Take the ___ to the second floor. (elevator)",
                    "lift",
                    "Write the British word for a pharmacy.",
                    ["chemist"],
                ),
                (
                    "Spot UK food words",
                    "Crisps and aubergine are on the menu.",
                    "British names for chips and eggplant",
                    [("Crisps", "Potato chips"), ("Aubergine", "Eggplant"), ("Courgette", "Zucchini")],
                    "A bag of salted ___, please. (potato chips)",
                    "crisps",
                    "Write the British word for zucchini.",
                    ["courgette"],
                ),
            ],
        ),
        (
            "Rail & Travel",
            "Navigate UK platforms, hotels, and polite directions.",
            [
                (
                    "Find the platform",
                    "The coach leaves from platform four.",
                    "Checking rail departure details",
                    [("Platform", "Train track area"), ("Carriage", "Train car"), ("Timetable", "Schedule")],
                    "Check the departure ___. (schedule)",
                    "timetable",
                    "Write the British word for a train car.",
                    ["carriage"],
                ),
                (
                    "Book a hotel room",
                    "I’ve booked a double room for two nights.",
                    "Confirming a two-night stay",
                    [("Booking", "Reservation"), ("Keycard", "Room key"), ("Ground floor", "First floor")],
                    "Your room is on the ___ floor. (street level)",
                    "ground",
                    "Write the UK term for a reservation.",
                    ["booking"],
                ),
                (
                    "Use UK time phrases",
                    "Let’s meet at half past seven.",
                    "Meeting at 7:30",
                    [("Half past", "30 minutes after"), ("Fortnight", "Two weeks"), ("Quarter to", "15 minutes before")],
                    "I’m visiting London for a ___. (two weeks)",
                    "fortnight",
                    "Write the British word for a two-week period.",
                    ["fortnight"],
                ),
                (
                    "Ask for directions",
                    "Go straight on past the roundabout.",
                    "Giving UK road directions",
                    [("Roundabout", "Traffic circle"), ("Pavement", "Sidewalk"), ("Zebra crossing", "Crosswalk")],
                    "Walk along the ___. (sidewalk)",
                    "pavement",
                    "Write the British word for a traffic circle.",
                    ["roundabout"],
                ),
            ],
        ),
    ],
    6: [
        (
            "Café & Dining",
            "Order coffee, ask prices, and enjoy Korean food.",
            [
                (
                    "Order coffee",
                    "커피 한 잔 주세요",
                    "One cup of coffee please",
                    [("커피", "Coffee"), ("빵", "Bread"), ("주스", "Juice")],
                    "___ 한 잔 주세요. (Coffee)",
                    "커피",
                    "Write “coffee” in Korean (romanization accepted).",
                    ["커피", "keopi"],
                ),
                (
                    "Ask the price",
                    "얼마예요?",
                    "How much is it",
                    [("원", "Won"), ("카드", "Card"), ("현금", "Cash")],
                    "이거 ___예요? (how much)",
                    "얼마",
                    "Write “how much is it?” in Korean (romanization accepted).",
                    ["얼마예요", "eolmayeyo"],
                ),
                (
                    "Say it is delicious",
                    "정말 맛있어요",
                    "It is really delicious",
                    [("밥", "Rice / meal"), ("김치", "Kimchi"), ("국", "Soup")],
                    "정말 ___있어요! (delicious)",
                    "맛",
                    "Write “delicious” in Korean (romanization accepted).",
                    ["맛있어요", "masisseoyo"],
                ),
                (
                    "Ask for the bill",
                    "계산해 주세요",
                    "Please check us out",
                    [("영수증", "Receipt"), ("메뉴", "Menu"), ("자리", "Seat")],
                    "___해 주세요. (calculate / pay)",
                    "계산",
                    "Write “menu” in Korean (romanization accepted).",
                    ["메뉴", "menyu"],
                ),
            ],
        ),
        (
            "Seoul & Travel",
            "Navigate streets, hotels, time, and polite requests.",
            [
                (
                    "Turn left or right",
                    "왼쪽으로 가세요",
                    "Go to the left",
                    [("왼쪽", "Left"), ("오른쪽", "Right"), ("앞", "Front")],
                    "___쪽으로 가세요. (right)",
                    "오른",
                    "Write “left” in Korean (romanization accepted).",
                    ["왼쪽", "oenjjok"],
                ),
                (
                    "Check into a hotel",
                    "예약했어요",
                    "I made a reservation",
                    [("방", "Room"), ("열쇠", "Key"), ("호텔", "Hotel")],
                    "___ 있어요. (room)",
                    "방",
                    "Write “hotel” in Korean (romanization accepted).",
                    ["호텔", "hotel"],
                ),
                (
                    "Ask the time",
                    "지금 몇 시예요?",
                    "What time is it now",
                    [("오늘", "Today"), ("내일", "Tomorrow"), ("지금", "Now")],
                    "___ 몇 시예요? (now)",
                    "지금",
                    "Write “today” in Korean (romanization accepted).",
                    ["오늘", "oneul"],
                ),
                (
                    "Ask for help",
                    "도와주세요",
                    "Please help me",
                    [("천천히", "Slowly"), ("다시", "Again"), ("괜찮아요", "It's okay")],
                    "___ 말해 주세요. (slowly)",
                    "천천히",
                    "Write “please help me” in Korean (romanization accepted).",
                    ["도와주세요", "dowajuseyo"],
                ),
            ],
        ),
    ],
    7: [
        (
            "Café & Dining",
            "Order meals, ask prices, and thank your host.",
            [
                (
                    "Order ramen",
                    "ラーメンをください",
                    "Ramen please",
                    [("ご飯", "Rice"), ("麺", "Noodles"), ("コーヒー", "Coffee")],
                    "___をください。 (coffee)",
                    "コーヒー",
                    "Write “coffee” in Japanese (romaji accepted).",
                    ["コーヒー", "koohii", "kohi", "kōhī"],
                ),
                (
                    "Ask the price",
                    "いくらですか",
                    "How much is it",
                    [("円", "Yen"), ("カード", "Card"), ("現金", "Cash")],
                    "これは___ですか。 (how much)",
                    "いくら",
                    "Write “how much” in Japanese (romaji accepted).",
                    ["いくら", "ikura"],
                ),
                (
                    "Say it is delicious",
                    "おいしいです",
                    "It is delicious",
                    [("甘い", "Sweet"), ("辛い", "Spicy"), ("熱い", "Hot")],
                    "とても___です！ (delicious)",
                    "おいしい",
                    "Write “delicious” in Japanese (romaji accepted).",
                    ["おいしい", "oishii"],
                ),
                (
                    "Ask for the bill",
                    "お会計をお願いします",
                    "The check please",
                    [("メニュー", "Menu"), ("席", "Seat"), ("レシート", "Receipt")],
                    "___をお願いします。 (check)",
                    "お会計",
                    "Write “menu” in Japanese (romaji accepted).",
                    ["メニュー", "menyu", "menyū"],
                ),
            ],
        ),
        (
            "Tokyo & Travel",
            "Buy tickets, check in, tell time, and ask for help.",
            [
                (
                    "Buy a train ticket",
                    "切符を一枚ください",
                    "One ticket please",
                    [("切符", "Ticket"), ("電車", "Train"), ("出口", "Exit")],
                    "___はどこですか。 (exit)",
                    "出口",
                    "Write “train” in Japanese (romaji accepted).",
                    ["電車", "でんしゃ", "densha"],
                ),
                (
                    "Check into a hotel",
                    "予約しています",
                    "I have a reservation",
                    [("部屋", "Room"), ("鍵", "Key"), ("ホテル", "Hotel")],
                    "___の鍵です。 (room)",
                    "部屋",
                    "Write “key” in Japanese (romaji accepted).",
                    ["鍵", "かぎ", "kagi"],
                ),
                (
                    "Ask the time",
                    "今何時ですか",
                    "What time is it now",
                    [("今日", "Today"), ("明日", "Tomorrow"), ("今", "Now")],
                    "___何時ですか。 (now)",
                    "今",
                    "Write “today” in Japanese (romaji accepted).",
                    ["今日", "きょう", "kyou", "kyo"],
                ),
                (
                    "Ask for help",
                    "すみません、助けてください",
                    "Excuse me please help",
                    [("ゆっくり", "Slowly"), ("もう一度", "One more time"), ("大丈夫", "All right")],
                    "___話してください。 (slowly)",
                    "ゆっくり",
                    "Write “slowly” in Japanese (romaji accepted).",
                    ["ゆっくり", "yukkuri"],
                ),
            ],
        ),
    ],
}


B1_UNITS = {
    2: [
        (
            "Travel & Hospitality",
            "Check into hotels, tell time, and navigate transit smoothly.",
            [
                ("Check into a hotel", "I have a reservation for two nights.", "Booking a hotel stay", [("Lobby", "Hotel entrance hall"), ("Keycard", "Electronic room key"), ("Checkout", "Time to leave the room")], "Do you have a ___ under Smith?", "reservation", "Write the word for booking a room ahead of time.", ["reservation"]),
                ("Tell the time", "What time does the museum open?", "Asking opening hours", [("Noon", "Twelve in the afternoon"), ("Quarter", "Fifteen minutes"), ("Schedule", "Timetable of events")], "It opens at a ___ past nine.", "quarter", "Write the word for twelve o'clock in the daytime.", ["noon"]),
                ("Talk about the weather", "It looks like it might rain.", "Forecasting rainy weather", [("Breeze", "Gentle wind"), ("Forecast", "Weather prediction"), ("Umbrella", "Rain shield")], "Bring an ___ just in case.", "umbrella", "Write the word for a light, pleasant wind.", ["breeze"]),
                ("Make weekend plans", "Let us catch a movie downtown.", "Suggesting weekend plans", [("Downtown", "City center"), ("Theater", "Cinema building"), ("Weekend", "Saturday and Sunday")], "Are you free this ___?", "weekend", "Write the American word for the city center.", ["downtown"]),
                ("Ride the subway", "Take the express line north.", "Navigating city transit", [("Transfer", "Switch trains"), ("Express", "Fast limited-stop train"), ("Exit", "Way out")], "You can ___ at Union Station.", "transfer", "Write the word for changing from one train to another.", ["transfer"]),
                ("Ask for help", "Could you point me to the gate?", "Requesting directions inside a terminal", [("Gate", "Boarding area"), ("Terminal", "Airport building"), ("Delay", "Late departure")], "Our flight leaves from ___ twelve.", "gate", "Write the word for a late departure.", ["delay"]),
            ],
        ),
        (
            "Work, Hobbies & Stories",
            "Discuss careers, health, shopping, and past experiences.",
            [
                ("Talk about hobbies", "I enjoy hiking on weekends.", "Sharing favorite pastimes", [("Hiking", "Walking in nature"), ("Sketch", "Quick drawing"), ("Concert", "Live music show")], "My favorite weekend hobby is ___.", "hiking", "Write the word for a live music performance.", ["concert"]),
                ("At work and study", "I have a meeting at ten.", "Discussing work schedules", [("Deadline", "Final due date"), ("Colleague", "Coworker"), ("Resume", "Work history summary")], "The project ___ is Friday.", "deadline", "Write another word for a coworker.", ["colleague"]),
                ("Health & pharmacy", "I need something for a headache.", "Asking for medicine", [("Pharmacy", "Drugstore"), ("Prescription", "Doctor's medicine order"), ("Fever", "High body temperature")], "Pick up medicine at the ___.", "pharmacy", "Write the word for a high body temperature.", ["fever"]),
                ("Shopping for clothes", "Do you have this in medium?", "Asking about clothing sizes", [("Fitting room", "Place to try clothes"), ("Receipt", "Purchase slip"), ("Jacket", "Outer coat")], "Try it on in the ___.", "fitting room", "Write the word for an outer coat.", ["jacket"]),
                ("Share past memories", "Last summer we visited Seattle.", "Talking about past trips", [("Memory", "Remembered moment"), ("Journey", "Long trip"), ("Postcard", "Mailed travel card")], "That trip was my favorite ___.", "memory", "Write the word for a long trip.", ["journey"]),
                ("Express opinions", "I think that is a great idea.", "Agreeing and sharing thoughts", [("Agree", "Share the same view"), ("Reason", "Supporting explanation"), ("Opinion", "Personal viewpoint")], "In my ___, this works best.", "opinion", "Write the verb meaning to share the same view.", ["agree"]),
                ("Story finale", "Thanks for an unforgettable trip.", "Wrapping up a journey", [("Grateful", "Thankful"), ("Farewell", "Goodbye wish"), ("Adventure", "Exciting experience")], "Every trip is a new ___.", "adventure", "Write a synonym for thankful.", ["grateful"]),
            ],
        ),
    ],
    3: [
        (
            "Viajes y Planes",
            "Reserve rooms, check schedules, and talk about weather and plans.",
            [
                ("Check into a hotel", "Tengo una reserva.", "I have a reservation", [("Llave", "Key"), ("Habitación", "Room"), ("Noche", "Night")], "La ___ está lista. (room)", "habitación", "Write “key” in Spanish.", ["llave", "la llave"]),
                ("Tell the time", "¿Qué hora es?", "What time is it?", [("Hora", "Hour"), ("Minuto", "Minute"), ("Temprano", "Early")], "¿Qué ___ es?", "hora", "Write “early” in Spanish.", ["temprano"]),
                ("Talk about the weather", "Hoy hace calor.", "Today it is warm", [("Sol", "Sun"), ("Lluvia", "Rain"), ("Viento", "Wind")], "Hoy hace mucho ___.", "sol", "Write “rain” in Spanish.", ["lluvia", "la lluvia"]),
                ("Make weekend plans", "Vamos al cine.", "Let us go to the cinema", [("Sábado", "Saturday"), ("Domingo", "Sunday"), ("Museo", "Museum")], "El ___ visito el museo.", "sábado", "Write “Sunday” in Spanish.", ["domingo"]),
                ("Ride the bus", "¿Dónde para el autobús?", "Where does the bus stop?", [("Parada", "Stop"), ("Billete", "Ticket"), ("Centro", "Downtown")], "Bajo en la próxima ___.", "parada", "Write “downtown” in Spanish.", ["centro", "el centro"]),
                ("Ask for directions", "¿Está lejos de aquí?", "Is it far from here?", [("Cerca", "Near"), ("Lejos", "Far"), ("Puente", "Bridge")], "Sigue todo ___.", "recto", "Write “near” in Spanish.", ["cerca"]),
            ],
        ),
        (
            "Vida Diaria y Opiniones",
            "Discuss hobbies, work, health, shopping, and past trips.",
            [
                ("Talk about hobbies", "Me gusta leer libros.", "I like to read books", [("Libro", "Book"), ("Música", "Music"), ("Viaje", "Trip")], "Escucho ___ española.", "música", "Write “book” in Spanish.", ["libro", "el libro"]),
                ("At work and study", "Trabajo en una oficina.", "I work in an office", [("Trabajo", "Work"), ("Escuela", "School"), ("Estudio", "Study")], "Estudio español cada ___.", "día", "Write “school” in Spanish.", ["escuela", "la escuela"]),
                ("Health & pharmacy", "Busco una farmacia.", "I am looking for a pharmacy", [("Médico", "Doctor"), ("Farmacia", "Pharmacy"), ("Salud", "Health")], "Necesito ir al ___.", "médico", "Write “pharmacy” in Spanish.", ["farmacia", "la farmacia"]),
                ("Shopping for clothes", "¿Puedo probármelo?", "Can I try it on?", [("Chaqueta", "Jacket"), ("Zapatos", "Shoes"), ("Talla", "Size")], "Esta ___ es perfecta.", "chaqueta", "Write “shoes” in Spanish.", ["zapatos", "los zapatos"]),
                ("Share past memories", "Ayer fuimos a la playa.", "Yesterday we went to the beach", [("Ayer", "Yesterday"), ("Playa", "Beach"), ("Montaña", "Mountain")], "___ vi un museo.", "Ayer", "Write “yesterday” in Spanish.", ["ayer"]),
                ("Express opinions", "Creo que es una buena idea.", "I think it is a good idea", [("Idea", "Idea"), ("Bueno", "Good"), ("Verdad", "True")], "Es una buena ___.", "idea", "Write “true” in Spanish.", ["verdad"]),
                ("Story finale", "¡Nos vemos pronto!", "See you soon!", [("Amigos", "Friends"), ("Historia", "Story"), ("Recuerdo", "Memory")], "Un ___ inolvidable.", "recuerdo", "Write “friends” in Spanish.", ["amigos", "los amigos"]),
            ],
        ),
    ],
    4: [
        (
            "Voyages et Projets",
            "Book hotels, tell time, check weather, and navigate transit.",
            [
                ("Check into a hotel", "J’ai une réservation.", "I have a reservation", [("Clé", "Key"), ("Chambre", "Room"), ("Nuit", "Night")], "La ___ est prête.", "chambre", "Write “key” in French.", ["clé", "la clé"]),
                ("Tell the time", "Quelle heure est-il ?", "What time is it?", [("Heure", "Hour"), ("Minute", "Minute"), ("Tôt", "Early")], "Quelle ___ est-il ?", "heure", "Write “early” in French.", ["tôt"]),
                ("Talk about the weather", "Il fait beau aujourd’hui.", "It is nice today", [("Soleil", "Sun"), ("Pluie", "Rain"), ("Vent", "Wind")], "Il y a du ___.", "soleil", "Write “rain” in French.", ["pluie", "la pluie"]),
                ("Make weekend plans", "Allons au cinéma.", "Let us go to the cinema", [("Samedi", "Saturday"), ("Dimanche", "Sunday"), ("Musée", "Museum")], "Je visite le ___.", "musée", "Write “Sunday” in French.", ["dimanche"]),
                ("Ride the metro", "Où est l’arrêt de bus ?", "Where is the bus stop?", [("Arrêt", "Stop"), ("Billet", "Ticket"), ("Quartier", "Neighborhood")], "Je descends au prochain ___.", "arrêt", "Write “neighborhood” in French.", ["quartier"]),
                ("Ask for directions", "Est-ce loin d’ici ?", "Is it far from here?", [("Près", "Near"), ("Loin", "Far"), ("Pont", "Bridge")], "Allez tout ___.", "droit", "Write “near” in French.", ["près"]),
            ],
        ),
        (
            "Quotidien et Récits",
            "Talk about hobbies, work, health, shopping, and memories.",
            [
                ("Talk about hobbies", "J’aime lire des livres.", "I like to read books", [("Livre", "Book"), ("Musique", "Music"), ("Voyage", "Trip")], "J’écoute de la ___.", "musique", "Write “book” in French.", ["livre", "le livre"]),
                ("At work and study", "Je travaille au bureau.", "I work at the office", [("Travail", "Work"), ("École", "School"), ("Étude", "Study")], "J’étudie à l’___.", "école", "Write “work” in French.", ["travail", "le travail"]),
                ("Health & pharmacy", "Je cherche une pharmacie.", "I am looking for a pharmacy", [("Médecin", "Doctor"), ("Pharmacie", "Pharmacy"), ("Eau", "Water")], "J’ai besoin d’un ___.", "médecin", "Write “pharmacy” in French.", ["pharmacie", "la pharmacie"]),
                ("Shopping for clothes", "Puis-je l’essayer ?", "Can I try it on?", [("Veste", "Jacket"), ("Chaussures", "Shoes"), ("Taille", "Size")], "Cette ___ est parfaite.", "veste", "Write “shoes” in French.", ["chaussures", "les chaussures"]),
                ("Share past memories", "Hier, nous sommes allés à Lyon.", "Yesterday we went to Lyon", [("Hier", "Yesterday"), ("Mer", "Sea"), ("Montagne", "Mountain")], "___, j’ai visité Paris.", "Hier", "Write “yesterday” in French.", ["hier"]),
                ("Express opinions", "À mon avis, c’est génial.", "In my opinion it is great", [("Idée", "Idea"), ("Avis", "Opinion"), ("Vrai", "True")], "C’est une bonne ___.", "idée", "Write “true” in French.", ["vrai"]),
                ("Story finale", "À très bientôt !", "See you very soon!", [("Amis", "Friends"), ("Histoire", "Story"), ("Souvenir", "Memory")], "Un beau ___ de voyage.", "souvenir", "Write “friends” in French.", ["amis", "les amis"]),
            ],
        ),
    ],
    5: [
        (
            "Travel & Everyday UK",
            "Book stays, tell time, chat about weather, and ride coaches.",
            [
                ("Check into a hotel", "I have booked a double room.", "Confirming a hotel booking", [("Reception", "Front desk"), ("En suite", "Private bathroom"), ("Booking", "Reservation")], "Is breakfast included in the ___?", "booking", "Write the British word for reservation.", ["booking"]),
                ("Tell the time", "It is half past three.", "Saying three-thirty", [("Half past", "Thirty minutes past"), ("Fortnight", "Two weeks"), ("Timetable", "Transit schedule")], "The train arrives at ___ four.", "half past", "Write the British word for two weeks.", ["fortnight"]),
                ("Talk about the weather", "It is a bit nippy outside.", "Saying it feels chilly", [("Drizzle", "Light steady rain"), ("Overcast", "Cloudy sky"), ("Brolly", "Umbrella")], "Grab your ___ before walking.", "brolly", "Write the British word for light rain.", ["drizzle"]),
                ("Make weekend plans", "Fancy going to the cinema?", "Inviting a friend to a film", [("Cinema", "Movie theater"), ("Matinee", "Afternoon showing"), ("Queue", "Waiting line")], "Shall we go to the ___ tonight?", "cinema", "Write the British word for a waiting line.", ["queue"]),
                ("Ride the coach", "Wait at the coach stop.", "Using intercity buses", [("Coach", "Long-distance bus"), ("Pavement", "Sidewalk"), ("Crossroads", "Intersection")], "Stay on the ___ while crossing.", "pavement", "Write the British word for a long-distance bus.", ["coach"]),
                ("Ask for directions", "Turn left at the roundabout.", "Following UK road signs", [("Roundabout", "Traffic circle"), ("Lift", "Elevator"), ("Car park", "Parking lot")], "Take the second exit on the ___.", "roundabout", "Write the British word for an elevator.", ["lift"]),
            ],
        ),
        (
            "Work, Shopping & Stories",
            "Discuss routines, chemists, clothes, and weekend stories.",
            [
                ("Talk about hobbies", "I love gardening on Sundays.", "Enjoying outdoor hobbies", [("Allotment", "Community garden plot"), ("Telly", "Television"), ("Novel", "Story book")], "I am reading a great ___.", "novel", "Write the informal UK word for television.", ["telly"]),
                ("At work and study", "I am on holiday next week.", "Taking time off work", [("Holiday", "Vacation"), ("CV", "Resume"), ("Term", "School semester")], "Send your ___ to the manager.", "cv", "Write the British word for vacation.", ["holiday"]),
                ("Health & chemist", "Pop down to the chemist.", "Visiting a UK pharmacy", [("Chemist", "Pharmacy"), ("Plaster", "Adhesive bandage"), ("GP", "Family doctor")], "Buy a ___ for that scrape.", "plaster", "Write the British word for a pharmacy.", ["chemist"]),
                ("Shopping for clothes", "Try this jumper on.", "Shopping for knitwear", [("Jumper", "Sweater"), ("Trainers", "Sneakers"), ("Till", "Cash register")], "Pay at the ___ by the door.", "till", "Write the British word for sneakers.", ["trainers"]),
                ("Share past memories", "We had a brilliant weekend.", "Describing a great trip", [("Brilliant", "Wonderful"), ("Lovely", "Very pleasant"), ("Cheers", "Thanks")], "That seaside trip was ___.", "brilliant", "Write the common UK word meaning very pleasant.", ["lovely"]),
                ("Express opinions", "I reckon that makes sense.", "Sharing a casual opinion", [("Reckon", "Think or suppose"), ("Spot on", "Exactly right"), ("Fair enough", "Reasonable")], "You are ___ about the route.", "spot on", "Write the UK verb meaning think or suppose.", ["reckon"]),
                ("Story finale", "Keep in touch and safe travels.", "Saying a warm farewell", [("Safe travels", "Have a good trip"), ("Mate", "Close friend"), ("Postcard", "Travel card")], "Send us a ___ from Bath.", "postcard", "Write the UK word for a close friend.", ["mate"]),
            ],
        ),
    ],
    6: [
        (
            "여행과 계획",
            "Book rooms, check times, talk about weather, and take the bus.",
            [
                ("Check into a hotel", "예약했어요.", "I made a reservation", [("방", "Room"), ("열쇠", "Key"), ("호텔", "Hotel")], "호텔 ___이 있어요.", "예약", "Write “room” in Korean (romanization accepted).", ["방", "bang"]),
                ("Tell the time", "지금 몇 시예요?", "What time is it now?", [("시간", "Time"), ("오전", "Morning AM"), ("오후", "Afternoon PM")], "지금 몇 ___예요?", "시", "Write “time” in Korean (romanization accepted).", ["시간", "sigan"]),
                ("Talk about the weather", "오늘 날씨가 좋아요.", "The weather is nice today", [("날씨", "Weather"), ("비", "Rain"), ("눈", "Snow")], "오늘 ___가 좋아요.", "날씨", "Write “rain” in Korean (romanization accepted).", ["비", "bi"]),
                ("Make weekend plans", "주말에 영화 봐요.", "Let us watch a movie on the weekend", [("주말", "Weekend"), ("영화", "Movie"), ("박물관", "Museum")], "___에 뭐 해요?", "주말", "Write “movie” in Korean (romanization accepted).", ["영화", "yeonghwa"]),
                ("Ride the bus", "버스 정류장이 어디예요?", "Where is the bus stop?", [("정류장", "Bus stop"), ("표", "Ticket"), ("시내", "Downtown")], "다음 ___에서 내려요.", "정류장", "Write “ticket” in Korean (romanization accepted).", ["표", "pyo"]),
                ("Ask for directions", "여기서 멀어요?", "Is it far from here?", [("가깝다", "Near"), ("멀다", "Far"), ("다리", "Bridge")], "쭉 ___ 가세요.", "직진", "Write “far” stem or word in Korean (romanization accepted).", ["멀다", "멀어요", "meolda"]),
            ],
        ),
        (
            "일상과 이야기",
            "Talk about hobbies, study, health, shopping, and memories.",
            [
                ("Talk about hobbies", "책 읽는 것을 좋아해요.", "I like reading books", [("책", "Book"), ("음악", "Music"), ("여행", "Trip")], "저는 ___을 읽어요.", "책", "Write “music” in Korean (romanization accepted).", ["음악", "eumak"]),
                ("At work and study", "한국어를 공부해요.", "I study Korean", [("회사", "Company"), ("학교", "School"), ("공부", "Study")], "매일 한국어를 ___해요.", "공부", "Write “school” in Korean (romanization accepted).", ["학교", "hakgyo"]),
                ("Health & pharmacy", "약국이 어디에 있어요?", "Where is the pharmacy?", [("병원", "Hospital"), ("약국", "Pharmacy"), ("약", "Medicine")], "___에 가야 해요.", "병원", "Write “pharmacy” in Korean (romanization accepted).", ["약국", "yakguk"]),
                ("Shopping for clothes", "입어 봐도 돼요?", "May I try it on?", [("옷", "Clothes"), ("신발", "Shoes"), ("사이즈", "Size")], "이 ___이 예뻐요.", "옷", "Write “shoes” in Korean (romanization accepted).", ["신발", "sinbal"]),
                ("Share past memories", "어제 부산에 갔어요.", "Yesterday I went to Busan", [("어제", "Yesterday"), ("바다", "Sea"), ("산", "Mountain")], "___ 친구를 만났어요.", "어제", "Write “yesterday” in Korean (romanization accepted).", ["어제", "eoje"]),
                ("Express opinions", "좋은 생각이에요.", "That is a good idea", [("생각", "Idea"), ("맞아요", "Correct"), ("정말", "Really")], "정말 좋은 ___이에요.", "생각", "Write “really” in Korean (romanization accepted).", ["정말", "jeongmal"]),
                ("Story finale", "곧 다시 만나요!", "See you again soon!", [("친구", "Friend"), ("추억", "Memory"), ("이야기", "Story")], "좋은 ___이 되었어요.", "추억", "Write “friend” in Korean (romanization accepted).", ["친구", "chingu"]),
            ],
        ),
    ],
    7: [
        (
            "旅行と予定",
            "Book rooms, check schedules, talk about weather, and ride buses.",
            [
                ("Check into a hotel", "予約があります。", "I have a reservation", [("部屋", "Room"), ("鍵", "Key"), ("ホテル", "Hotel")], "___をお願いします。", "予約", "Write “room” in Japanese (romaji accepted).", ["部屋", "へや", "heya"]),
                ("Tell the time", "何時に開きますか。", "What time does it open?", [("時間", "Time"), ("朝", "Morning"), ("夜", "Evening")], "九___に開きます。", "時", "Write “morning” in Japanese (romaji accepted).", ["朝", "あさ", "asa"]),
                ("Talk about the weather", "今日はいい天気ですね。", "The weather is nice today", [("天気", "Weather"), ("雨", "Rain"), ("晴れ", "Sunny")], "明日は___です。", "雨", "Write “rain” in Japanese (romaji accepted).", ["雨", "あめ", "ame"]),
                ("Make weekend plans", "週末に映画を見ます。", "I will watch a movie on the weekend", [("週末", "Weekend"), ("映画", "Movie"), ("美術館", "Museum")], "___に京都へ行きます。", "週末", "Write “movie” in Japanese (romaji accepted).", ["映画", "えいが", "eiga"]),
                ("Ride the bus", "バス停はどこですか。", "Where is the bus stop?", [("バス停", "Bus stop"), ("切符", "Ticket"), ("次", "Next")], "___で降ります。", "次", "Write “ticket” in Japanese (romaji accepted).", ["切符", "きっぷ", "kippu"]),
                ("Ask for directions", "ここから遠いですか。", "Is it far from here?", [("近い", "Near"), ("遠い", "Far"), ("まっすぐ", "Straight")], "___行ってください。", "まっすぐ", "Write “near” in Japanese (romaji accepted).", ["近い", "ちかい", "chikai"]),
            ],
        ),
        (
            "毎日と物語",
            "Share hobbies, work, health, shopping, and travel stories.",
            [
                ("Talk about hobbies", "本を読むのが好きです。", "I like reading books", [("本", "Book"), ("音楽", "Music"), ("旅行", "Travel")], "よく___を聞きます。", "音楽", "Write “book” in Japanese (romaji accepted).", ["本", "ほん", "hon"]),
                ("At work and study", "日本語を勉強しています。", "I am studying Japanese", [("会社", "Company"), ("学校", "School"), ("勉強", "Study")], "毎日___しています。", "勉強", "Write “school” in Japanese (romaji accepted).", ["学校", "がっこう", "gakkou"]),
                ("Health & pharmacy", "薬局はどこですか。", "Where is the pharmacy?", [("病院", "Hospital"), ("薬局", "Pharmacy"), ("薬", "Medicine")], "___へ行きます。", "病院", "Write “pharmacy” in Japanese (romaji accepted).", ["薬局", "やっきょく", "yakkyoku"]),
                ("Shopping for clothes", "試着してもいいですか。", "May I try it on?", [("服", "Clothes"), ("靴", "Shoes"), ("サイズ", "Size")], "この___が欲しいです。", "靴", "Write “clothes” in Japanese (romaji accepted).", ["服", "ふく", "fuku"]),
                ("Share past memories", "昨日、海へ行きました。", "Yesterday I went to the sea", [("昨日", "Yesterday"), ("海", "Sea"), ("山", "Mountain")], "___、友達に会いました。", "昨日", "Write “yesterday” in Japanese (romaji accepted).", ["昨日", "きのう", "kinou"]),
                ("Express opinions", "いい考えだと思います。", "I think that is a good idea", [("考え", "Idea"), ("本当", "True"), ("大事", "Important")], "とてもいい___です。", "考え", "Write “important” in Japanese (romaji accepted).", ["大事", "だいじ", "daiji"]),
                ("Story finale", "また会いましょう！", "Let us meet again!", [("友達", "Friends"), ("思い出", "Memory"), ("物語", "Story")], "素敵な___になりました。", "思い出", "Write “friends” in Japanese (romaji accepted).", ["友達", "ともだち", "tomodachi"]),
            ],
        ),
    ],
}

def _seed_unit_lessons(db, cid, unit_id, unit_title, unit_desc, lessons, start_offset, prev_skill):
    db.execute(
        "INSERT OR IGNORE INTO units VALUES (?,?,?,?)",
        (unit_id, cid, unit_title, unit_desc),
    )
    if unit_offset := start_offset:
        _ = unit_offset
    for i, (goal, phrase, meaning, pairs, blank, word, prompt, answers) in enumerate(lessons, 1):
        skill = cid * 100 + start_offset + i
        if not db.execute("SELECT 1 FROM skills WHERE id=?", (skill,)).fetchone():
            db.execute(
                "INSERT INTO skills VALUES (?,?,?,?)",
                (skill, unit_id, goal, prev_skill),
            )
            db.execute("INSERT INTO lessons VALUES (?,?,15)", (skill, skill))
            rng = random.Random(skill)

            def mix(items, rng=rng):
                return rng.sample(items, k=len(items))

            choices = [lesson[2] for lesson in lessons]
            bank_words = meaning.split() + [w for w in ("tomorrow", "garden") if w not in meaning.split()]
            exercises = [
                (
                    "choice",
                    "Choose the correct meaning",
                    {"text": phrase, "options": mix(choices)},
                    [meaning],
                ),
                (
                    "bank",
                    "Build the meaning in English" if skill == 203 else (
                        "Describe the meaning in English" if cid in (2, 5) else "Translate into English"
                    ),
                    {"text": phrase, "words": mix(bank_words)},
                    [meaning],
                ),
                (
                    "match",
                    "Match the pairs",
                    {"left": mix([a for a, b in pairs]), "right": mix([b for a, b in pairs])},
                    dict(pairs),
                ),
                (
                    "blank",
                    "Fill in the blank",
                    {"text": blank, "options": mix([lesson[5] for lesson in lessons])},
                    [word],
                ),
                ("typed", "Write your answer", {"text": prompt}, answers),
            ]
            for pos, (kind, question, body, key) in enumerate(exercises):
                db.execute(
                    "INSERT INTO exercises(lesson_id,position,kind,prompt,body,answers) VALUES (?,?,?,?,?,?)",
                    (skill, pos, kind, question, json.dumps(body), json.dumps(key)),
                )
            db.execute("INSERT OR IGNORE INTO phrases VALUES (?,?,?,?)", (skill, cid, phrase, meaning))
        prev_skill = skill
    return prev_skill


def seed_catalog(db):
    for cid, (name, native, locale, flag) in COURSES.items():
        db.execute("INSERT OR IGNORE INTO courses VALUES (?,?, 'Beginner')", (cid, name))
        db.execute(
            "INSERT OR IGNORE INTO course_details VALUES (?,?,?,?)", (cid, native, locale, flag)
        )
        if cid == 1:
            continue
        unit1_id = cid * 100
        db.execute(
            "UPDATE units SET description=? WHERE id=? AND description=?",
            ("Practise four everyday conversations.", unit1_id, "Practise three everyday conversations."),
        )
        prev = _seed_unit_lessons(
            db,
            cid,
            unit1_id,
            "Everyday " + name,
            "Practise four everyday conversations.",
            STARTERS[cid],
            0,
            None,
        )
        for u_idx, (u_title, u_desc, u_lessons) in enumerate(EXTRA_UNITS[cid] + B1_UNITS[cid], 1):
            prev = _seed_unit_lessons(
                db,
                cid,
                cid * 100 + u_idx,
                u_title,
                u_desc,
                u_lessons,
                u_idx * 10,
                prev,
            )
    repair_directions(db)
    db.execute("INSERT OR IGNORE INTO enrollment VALUES (1,1)")


def repair_directions(db):
    """Update previously seeded exercises without replacing their IDs or attempt history."""
    old = "I am looking for the train"
    phrase, meaning = STARTERS[2][2][1:3]
    db.execute("UPDATE phrases SET english=? WHERE id=203 AND english=?", (meaning, old))
    rows = db.execute(
        """SELECT id, lesson_id, kind, body FROM exercises
           WHERE lesson_id BETWEEN 201 AND 204 AND kind IN ('choice', 'bank')"""
    ).fetchall()
    for exercise_id, lesson_id, kind, raw in rows:
        body = json.loads(raw)
        if kind == "choice" and old in body["options"]:
            body["options"] = [meaning if option == old else option for option in body["options"]]
            db.execute("UPDATE exercises SET body=? WHERE id=?", (json.dumps(body), exercise_id))
        if lesson_id == 203:
            if kind == "bank" and body["text"] == phrase and "looking" in body["words"]:
                words = meaning.split() + ["tomorrow", "garden"]
                body["words"] = random.Random(203).sample(words, len(words))
                db.execute(
                    "UPDATE exercises SET prompt=?, body=? WHERE id=?",
                    ("Build the meaning in English", json.dumps(body), exercise_id),
                )
            db.execute(
                "UPDATE exercises SET answers=? WHERE id=? AND answers=?",
                (json.dumps([meaning]), exercise_id, json.dumps([old])),
            )


def catalog(db):
    rows = db.execute("""SELECT c.id,c.name,d.native,d.locale,d.flag,
        COUNT(DISTINCT l.id) lessons,COUNT(e.id) exercises FROM courses c JOIN course_details d ON d.course_id=c.id
        JOIN units u ON u.course_id=c.id JOIN skills s ON s.unit_id=u.id JOIN lessons l ON l.skill_id=s.id
        JOIN exercises e ON e.lesson_id=l.id GROUP BY c.id ORDER BY c.id=1,c.id""")
    goals = {}
    for cid, title in db.execute(
        "SELECT u.course_id,s.title FROM units u JOIN skills s ON s.unit_id=u.id ORDER BY s.id"
    ):
        goals.setdefault(cid, []).append(title)
    return [{**r, "goals": goals[r["id"]][:3]} for r in rows]
