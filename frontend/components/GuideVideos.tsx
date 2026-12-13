"use client";
import { useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { speakText } from "../lib/speech";

type VideoLesson = {
  id: string;
  language: string;
  flag: string;
  locale: string;
  title: string;
  description: string;
  video: string;
  audio: string;
  phrases: { text: string; meaning: string }[];
};

const AI_VIDEOS: VideoLesson[] = [
  {
    id: "it",
    language: "Italian",
    flag: "it",
    locale: "it-IT",
    title: "Italian Essentials · Café & Greetings",
    description:
      "Learn polite daytime greetings, how to order an espresso at an Italian bar, and how to thank the barista.",
    video: "/media/italian-essentials.webm",
    audio: "/audio/guide-italian.wav",
    phrases: [
      { text: "Buongiorno!", meaning: "Good morning! / Hello!" },
      { text: "Un caffè, per favore.", meaning: "A coffee, please." },
      { text: "Grazie mille!", meaning: "Thank you very much!" },
    ],
  },
  {
    id: "es",
    language: "Spanish",
    flag: "es",
    locale: "es-ES",
    title: "Spanish Essentials · Madrid Café",
    description:
      "Practise morning greetings, ordering drinks with 'por favor', and asking for the bill at a café.",
    video: "/media/spanish-essentials.webm",
    audio: "/audio/guide-spanish.wav",
    phrases: [
      { text: "Buenos días.", meaning: "Good morning." },
      { text: "Un café, por favor.", meaning: "A coffee, please." },
      { text: "La cuenta, por favor.", meaning: "The bill, please." },
    ],
  },
  {
    id: "fr",
    language: "French",
    flag: "fr",
    locale: "fr-FR",
    title: "French Essentials · At the Bakery",
    description:
      "Master essential French bakery etiquette: greeting the baker first, requesting a baguette politely, and saying goodbye.",
    video: "/media/french-essentials.webm",
    audio: "/audio/guide-french.wav",
    phrases: [
      { text: "Bonjour!", meaning: "Hello / Good day!" },
      { text: "Une baguette, s'il vous plaît.", meaning: "A baguette, please." },
      { text: "Merci beaucoup!", meaning: "Thank you very much!" },
    ],
  },
  {
    id: "jp-kr",
    language: "Japanese & Korean",
    flag: "jp",
    locale: "ja-JP",
    title: "Japanese & Korean · Polite Greetings",
    description:
      "Hear polite beginner greetings and thank-you expressions in both Japanese and Korean with romanized cues.",
    video: "/media/japanese-korean-greetings.webm",
    audio: "/audio/guide-greetings.wav",
    phrases: [
      { text: "おはようございます", meaning: "Ohayou gozaimasu · Good morning (Japanese)" },
      { text: "ありがとうございます", meaning: "Arigatou gozaimasu · Thank you (Japanese)" },
      { text: "안녕하세요", meaning: "Annyeonghaseyo · Hello (Korean)" },
    ],
  },
  {
    id: "jp-trace",
    language: "Japanese Tracing",
    flag: "jp",
    locale: "ja-JP",
    title: "Japanese Kana · Animated Stroke Tracing",
    description:
      "Watch stroke-by-stroke animated tracing for Hiragana (あ・い・う) and Katakana (カ) with numbered stroke order and voice guidance.",
    video: "/media/japanese-tracing.webm",
    audio: "/audio/trace-japanese.wav",
    phrases: [
      { text: "あ", meaning: "a · 3 strokes (ありがとう)" },
      { text: "い", meaning: "i · 2 strokes (いいえ)" },
      { text: "う", meaning: "u · 2 strokes (うみ)" },
      { text: "カ", meaning: "ka · 2 strokes (カフェ)" },
    ],
  },
  {
    id: "kr-trace",
    language: "Korean Tracing",
    flag: "kr",
    locale: "ko-KR",
    title: "Korean Hangul · Animated Stroke Tracing",
    description:
      "Follow animated stroke-order tracing for foundational Hangul consonants and vowels (ㄱ・ㄴ・ㅁ・ㅏ) with spoken pronunciation.",
    video: "/media/korean-tracing.webm",
    audio: "/audio/trace-korean.wav",
    phrases: [
      { text: "ㄱ", meaning: "Giyeok (g / k) · 1 stroke" },
      { text: "ㄴ", meaning: "Nieun (n) · 1 stroke" },
      { text: "ㅁ", meaning: "Mieum (m) · 3 strokes" },
      { text: "ㅏ", meaning: "Vowel a · 2 strokes" },
    ],
  },
  {
    id: "romance-trace",
    language: "Accents Tracing",
    flag: "it",
    locale: "it-IT",
    title: "Romance Accents · Animated Stroke Tracing",
    description:
      "Master writing and placing Italian grave accents (è), Spanish tildes (ñ), and French cedillas (ç) with animated stroke paths.",
    video: "/media/romance-accents-tracing.webm",
    audio: "/audio/trace-romance.wav",
    phrases: [
      { text: "è", meaning: "Italian grave e (caffè · tè)" },
      { text: "ñ", meaning: "Spanish eñe (español · mañana)" },
      { text: "ç", meaning: "French cédille (français · garçon)" },
    ],
  },
  {
    id: "it-trace",
    language: "Italian Tracing",
    flag: "it",
    locale: "it-IT",
    title: "Italian · Animated Phrase & Accent Tracing",
    description:
      "Watch Pip trace Italian accents (è) and greeting initials (Buongiorno, Grazie) stroke by stroke.",
    video: "/media/italian-phrase-tracing.webm",
    audio: "/audio/trace-italian.wav",
    phrases: [
      { text: "è", meaning: "Caffè · è (is)" },
      { text: "Buongiorno!", meaning: "Good morning!" },
      { text: "Grazie!", meaning: "Thank you!" },
    ],
  },
  {
    id: "es-trace",
    language: "Spanish Tracing",
    flag: "es",
    locale: "es-ES",
    title: "Spanish · Animated Tilde & Punctuation Tracing",
    description:
      "Watch Pip trace Spanish ñ, upside-down question mark ¿, and acute á stroke by stroke.",
    video: "/media/spanish-phrase-tracing.webm",
    audio: "/audio/trace-spanish.wav",
    phrases: [
      { text: "ñ", meaning: "Español · mañana" },
      { text: "¿Cómo estás?", meaning: "How are you?" },
      { text: "á", meaning: "Gracias · más" },
    ],
  },
  {
    id: "fr-trace",
    language: "French Tracing",
    flag: "fr",
    locale: "fr-FR",
    title: "French · Animated Cedilla & Accent Tracing",
    description:
      "Watch Pip trace French ç, é, and circumflex î stroke by stroke with spoken pronunciation.",
    video: "/media/french-phrase-tracing.webm",
    audio: "/audio/trace-french.wav",
    phrases: [
      { text: "ç", meaning: "Français · garçon" },
      { text: "é", meaning: "Café · enchanté" },
      { text: "î", meaning: "S'il vous plaît" },
    ],
  },
  {
    id: "en-trace",
    language: "English Tracing",
    flag: "us",
    locale: "en-US",
    title: "English · Animated Greeting & Letter Tracing",
    description:
      "Watch Pip trace cheerful English greeting letters and punctuation stroke by stroke.",
    video: "/media/english-phrase-tracing.webm",
    audio: "/audio/trace-english.wav",
    phrases: [
      { text: "H", meaning: "Hello! Nice to meet you!" },
      { text: "C", meaning: "Coffee / Cheers!" },
      { text: "!", meaning: "Have a great trip!" },
    ],
  },
  {
    id: "cafe-trace",
    language: "Café Guide",
    flag: "it",
    locale: "it-IT",
    title: "Café Ordering · Animated Pip Guide",
    description:
      "Trace café essentials C (Caffè), T (Tea), and P (Per favore) with Pip's studio narration.",
    video: "/media/cafe-ordering-tracing.webm",
    audio: "/audio/trace-cafe.wav",
    phrases: [
      { text: "Un caffè, per favore!", meaning: "A coffee, please!" },
      { text: "Un tè", meaning: "A tea" },
    ],
  },
  {
    id: "station-trace",
    language: "Station Guide",
    flag: "es",
    locale: "es-ES",
    title: "Train Station · Animated Pip Guide",
    description:
      "Trace station vocabulary S (Station), T (Ticket), and Platform 4 with Pip.",
    video: "/media/station-tickets-tracing.webm",
    audio: "/audio/trace-station.wav",
    phrases: [
      { text: "Dov'è la stazione?", meaning: "Where is the station?" },
      { text: "Binario 4", meaning: "Platform 4" },
    ],
  },
  {
    id: "bakery-trace",
    language: "Bakery & Market",
    flag: "fr",
    locale: "fr-FR",
    title: "Bakery & Market · Animated Pip Guide",
    description:
      "Trace B (Baguette), M (Market), and € (How much?) with animated stroke order.",
    video: "/media/bakery-market-tracing.webm",
    audio: "/audio/trace-bakery.wav",
    phrases: [
      { text: "Une baguette, s'il vous plaît.", meaning: "A baguette, please." },
      { text: "Quanto costa?", meaning: "How much does it cost?" },
    ],
  },
  {
    id: "greetings-trace",
    language: "Greetings Guide",
    flag: "gb",
    locale: "en-GB",
    title: "First Greetings · Animated Pip Guide",
    description:
      "Trace H (Hello), N (Nice to meet you), and W (Welcome) for your very first lesson.",
    video: "/media/greetings-intro-tracing.webm",
    audio: "/audio/trace-greetings.wav",
    phrases: [
      { text: "Hello! Nice to meet you!", meaning: "Universal first greeting" },
      { text: "Welcome!", meaning: "Benvenuto!" },
    ],
  },
  {
    id: "directions-trace",
    language: "Directions Guide",
    flag: "it",
    locale: "it-IT",
    title: "Travel Directions · Animated Pip Guide",
    description:
      "Trace L (Left), R (Right), and ↑ (Straight ahead) to navigate any city plaza.",
    video: "/media/travel-directions-tracing.webm",
    audio: "/audio/trace-directions.wav",
    phrases: [
      { text: "A sinistra", meaning: "To the left" },
      { text: "A destra", meaning: "To the right" },
      { text: "Sempre dritto", meaning: "Straight ahead" },
    ],
  },
  {
    id: "numbers-trace",
    language: "Numbers",
    flag: "it",
    locale: "it-IT",
    title: "Numbers & Counting · Pip Guide",
    description: "Trace 1, 2, 3 with everyday travel quantities.",
    video: "/media/numbers-counting-tracing.webm",
    audio: "/audio/trace-numbers.wav",
    phrases: [{ text: "Un biglietto, grazie!", meaning: "One ticket, thanks!" }],
  },
  {
    id: "time-trace",
    language: "Time",
    flag: "es",
    locale: "es-ES",
    title: "Time & Schedules · Pip Guide",
    description: "Trace 9, :, and h to read departure boards and schedules.",
    video: "/media/time-schedules-tracing.webm",
    audio: "/audio/trace-time.wav",
    phrases: [{ text: "Che ore sono?", meaning: "What time is it?" }],
  },
  {
    id: "weather-trace",
    language: "Weather",
    flag: "fr",
    locale: "fr-FR",
    title: "Weather & Seasons · Pip Guide",
    description: "Trace S (Sun), R (Rain), and C (Cold/Cool) with weather phrases.",
    video: "/media/weather-seasons-tracing.webm",
    audio: "/audio/trace-weather.wav",
    phrases: [{ text: "Oggi c'è il sole!", meaning: "It's sunny today!" }],
  },
  {
    id: "hotel-trace",
    language: "Hotels",
    flag: "it",
    locale: "it-IT",
    title: "Hotel Check-In · Pip Guide",
    description: "Trace H (Hotel), K (Key), and P (Passport) at reception.",
    video: "/media/hotel-checkin-tracing.webm",
    audio: "/audio/trace-hotel.wav",
    phrases: [{ text: "Ho una prenotazione.", meaning: "I have a reservation." }],
  },
  {
    id: "shopping-trace",
    language: "Shopping",
    flag: "es",
    locale: "es-ES",
    title: "Shopping & Clothes · Pip Guide",
    description: "Trace sizes S, M, and L for clothing stores.",
    video: "/media/shopping-clothes-tracing.webm",
    audio: "/audio/trace-shopping.wav",
    phrases: [{ text: "Avete una taglia M?", meaning: "Do you have size M?" }],
  },
  {
    id: "health-trace",
    language: "Health",
    flag: "fr",
    locale: "fr-FR",
    title: "Health & Pharmacy · Pip Guide",
    description: "Trace the pharmacy cross +, A (Aid), and F (First aid).",
    video: "/media/health-pharmacy-tracing.webm",
    audio: "/audio/trace-health.wav",
    phrases: [{ text: "Dov'è la farmacia?", meaning: "Where is the pharmacy?" }],
  },
  {
    id: "work-trace",
    language: "Work & Study",
    flag: "us",
    locale: "en-US",
    title: "Work & Study · Pip Guide",
    description: "Trace W (Work), U (University), and @ for office conversations.",
    video: "/media/work-study-tracing.webm",
    audio: "/audio/trace-work.wav",
    phrases: [{ text: "Lavoro in ufficio.", meaning: "I work in an office." }],
  },
  {
    id: "hobbies-trace",
    language: "Hobbies",
    flag: "gb",
    locale: "en-GB",
    title: "Hobbies & Weekend · Pip Guide",
    description: "Trace M (Music), A (Art), and V (Vacation) for weekend plans.",
    video: "/media/hobbies-weekend-tracing.webm",
    audio: "/audio/trace-hobbies.wav",
    phrases: [{ text: "Buon weekend!", meaning: "Have a great weekend!" }],
  },
  {
    id: "dining-trace",
    language: "Dining",
    flag: "it",
    locale: "it-IT",
    title: "Lunch & Dinner · Pip Guide",
    description: "Trace D (Dinner), W (Water), and V (Vino/Vegetarian) at restaurants.",
    video: "/media/food-dining-tracing.webm",
    audio: "/audio/trace-dining.wav",
    phrases: [{ text: "Un tavolo per due!", meaning: "A table for two!" }],
  },
  {
    id: "opinions-trace",
    language: "Opinions",
    flag: "es",
    locale: "es-ES",
    title: "Memories & Opinions · Pip Guide",
    description: "Trace I (I think), Y (Yesterday), and ? for B1 storytelling.",
    video: "/media/past-opinions-tracing.webm",
    audio: "/audio/trace-opinions.wav",
    phrases: [{ text: "Secondo me è bello!", meaning: "In my opinion it's great!" }],
  },
  ...[
    ["family-people-tracing", "trace-family.wav", "Family", "it", "it-IT", "Family & People · Pip Guide", "La mia famiglia!"],
    ["colors-shapes-tracing", "trace-colors.wav", "Colors", "es", "es-ES", "Colors & Style · Pip Guide", "Una mela rossa!"],
    ["animals-nature-tracing", "trace-animals.wav", "Nature", "fr", "fr-FR", "Animals & Nature · Pip Guide", "Un gatto piccolo."],
    ["airport-flight-tracing", "trace-airport.wav", "Airport", "us", "en-US", "Airport & Flights · Pip Guide", "Gate B12!"],
    ["taxi-rides-tracing", "trace-taxi.wav", "Taxi", "it", "it-IT", "Taxi & City Rides · Pip Guide", "Al centro, per favore."],
    ["subway-metro-tracing", "trace-subway.wav", "Metro", "fr", "fr-FR", "Subway & Metro · Pip Guide", "La linea rossa."],
    ["breakfast-brunch-tracing", "trace-breakfast.wav", "Breakfast", "it", "it-IT", "Breakfast & Pastries · Pip Guide", "Un cornetto caldo!"],
    ["fruits-veggies-tracing", "trace-fruits.wav", "Groceries", "es", "es-ES", "Fruits & Groceries · Pip Guide", "Una mela fresca."],
    ["desserts-gelato-tracing", "trace-desserts.wav", "Desserts", "it", "it-IT", "Gelato & Sweets · Pip Guide", "Un gelato al cioccolato!"],
    ["emergency-help-tracing", "trace-emergency.wav", "Help", "es", "es-ES", "Emergency & Help · Pip Guide", "Mi può aiutare?"],
    ["banking-money-tracing", "trace-banking.wav", "Money", "us", "en-US", "Money & Cards · Pip Guide", "Posso pagare con carta?"],
    ["post-mail-tracing", "trace-post.wav", "Post", "gb", "en-GB", "Post & Parcels · Pip Guide", "Mando una cartolina!"],
    ["phone-tech-tracing", "trace-tech.wav", "Tech", "us", "en-US", "Phone & Wi-Fi · Pip Guide", "C'è il Wi-Fi qui?"],
    ["home-rooms-tracing", "trace-home.wav", "Home", "fr", "fr-FR", "Home & Rooms · Pip Guide", "Benvenuti a casa!"],
    ["sports-fitness-tracing", "trace-sports.wav", "Sports", "es", "es-ES", "Sports & Fitness · Pip Guide", "Gioco a calcio!"],
    ["music-concert-tracing", "trace-music.wav", "Music", "it", "it-IT", "Music & Concerts · Pip Guide", "Mi piace la musica!"],
    ["cinema-theater-tracing", "trace-cinema.wav", "Cinema", "fr", "fr-FR", "Cinema & Theater · Pip Guide", "Guardiamo un film!"],
    ["festivals-holidays-tracing", "trace-festivals.wav", "Festivals", "es", "es-ES", "Festivals & Holidays · Pip Guide", "Buona festa!"],
    ["cooking-kitchen-tracing", "trace-cooking.wav", "Cooking", "it", "it-IT", "Cooking & Recipes · Pip Guide", "Cuciniamo insieme!"],
    ["restaurant-menu-tracing", "trace-menu.wav", "Menu", "fr", "fr-FR", "Reading the Menu · Pip Guide", "Il menù, per favore."],
    ["pronouns-verbs-tracing", "trace-pronouns.wav", "Grammar", "es", "es-ES", "Pronouns & Verbs · Pip Guide", "Io parlo italiano."],
    ["questions-who-where-tracing", "trace-questions.wav", "Questions", "it", "it-IT", "Question Words · Pip Guide", "Dov'è il museo?"],
    ["polite-requests-tracing", "trace-polite.wav", "Polite", "fr", "fr-FR", "Polite Requests · Pip Guide", "Mi scusi!"],
    ["future-plans-tracing", "trace-future.wav", "Future", "es", "es-ES", "Future Plans · Pip Guide", "Domani parto per Roma!"],
    ["farewell-see-you-tracing", "trace-farewell.wav", "Farewells", "it", "it-IT", "Farewells & Wishes · Pip Guide", "Arrivederci, a presto!"],
    ["beach-coast-tracing", "trace-beach.wav", "Beach", "it", "it-IT", "Beach & Coast · Pip Guide", "Andiamo in spiaggia!"],
    ["mountain-hiking-tracing", "trace-mountain.wav", "Mountains", "it", "it-IT", "Mountains & Hiking · Pip Guide", "Che bella vista!"],
    ["museum-art-tracing", "trace-museum.wav", "Museums", "fr", "fr-FR", "Museums & Art · Pip Guide", "Il museo apre alle nove."],
    ["library-books-tracing", "trace-library.wav", "Library", "es", "es-ES", "Library & Books · Pip Guide", "Leggo un libro."],
    ["garden-flowers-tracing", "trace-garden.wav", "Garden", "it", "it-IT", "Garden & Flowers · Pip Guide", "Che bel fiore!"],
    ["ocean-boats-tracing", "trace-ocean.wav", "Ocean", "es", "es-ES", "Ocean & Boats · Pip Guide", "Prendiamo la barca."],
    ["camping-forest-tracing", "trace-camping.wav", "Camping", "fr", "fr-FR", "Camping & Forest · Pip Guide", "Dormiamo in tenda."],
    ["bicycle-cycling-tracing", "trace-bicycle.wav", "Cycling", "it", "it-IT", "Cycling & Bikes · Pip Guide", "Vado in bicicletta."],
    ["driving-roads-tracing", "trace-driving.wav", "Driving", "es", "es-ES", "Driving & Roads · Pip Guide", "Guido con calma."],
    ["parking-garage-tracing", "trace-parking.wav", "Parking", "it", "it-IT", "Parking & Signs · Pip Guide", "Dove si parcheggia?"],
    ["luggage-baggage-tracing", "trace-luggage.wav", "Luggage", "fr", "fr-FR", "Luggage & Packing · Pip Guide", "La mia valigia!"],
    ["passport-customs-tracing", "trace-customs.wav", "Customs", "gb", "en-GB", "Passport & Customs · Pip Guide", "Ecco il passaporto."],
    ["currency-exchange-tracing", "trace-exchange.wav", "Currency", "it", "it-IT", "Currency Exchange · Pip Guide", "Vorrei cambiare soldi."],
    ["tipping-receipt-tracing", "trace-receipt.wav", "Receipts", "es", "es-ES", "Tips & Receipts · Pip Guide", "Lo scontrino, grazie."],
    ["bakery-sweets-tracing", "trace-pastry.wav", "Pastries", "fr", "fr-FR", "Bakery Pastries · Pip Guide", "Un pasticcino fresco!"],
    ["pizza-pasta-tracing", "trace-pasta.wav", "Pizza & Pasta", "it", "it-IT", "Pizza & Pasta · Pip Guide", "Un piatto di pasta!"],
    ["seafood-grill-tracing", "trace-seafood.wav", "Seafood", "es", "es-ES", "Seafood & Grill · Pip Guide", "Pesce fresco oggi!"],
    ["spices-herbs-tracing", "trace-spices.wav", "Spices", "it", "it-IT", "Spices & Herbs · Pip Guide", "Con basilico fresco."],
    ["drinks-smoothies-tracing", "trace-drinks.wav", "Drinks", "fr", "fr-FR", "Juices & Drinks · Pip Guide", "Acqua naturale, grazie."],
    ["dinner-party-tracing", "trace-dinner.wav", "Dinner Party", "it", "it-IT", "Dinner Party · Pip Guide", "A cena stasera!"],
    ["clothing-shoes-tracing", "trace-shoes.wav", "Shoes", "fr", "fr-FR", "Shoes & Jackets · Pip Guide", "Che belle scarpe!"],
    ["jewelry-gifts-tracing", "trace-gifts.wav", "Gifts", "es", "es-ES", "Gifts & Souvenirs · Pip Guide", "Un regalo per te!"],
    ["haircut-salon-tracing", "trace-salon.wav", "Salon", "fr", "fr-FR", "Salon & Haircut · Pip Guide", "Taglio di capelli."],
    ["laundry-cleaning-tracing", "trace-laundry.wav", "Laundry", "it", "it-IT", "Laundry & Care · Pip Guide", "Dov'è la lavanderia?"],
    ["dentist-clinic-tracing", "trace-clinic.wav", "Clinic", "es", "es-ES", "Clinic & Dentist · Pip Guide", "Ho un appuntamento."],
    ["fitness-yoga-tracing", "trace-yoga.wav", "Yoga", "gb", "en-GB", "Yoga & Stretching · Pip Guide", "Respira piano."],
    ["swimming-pool-tracing", "trace-swim.wav", "Swimming", "it", "it-IT", "Pool & Swimming · Pip Guide", "Nuotiamo in piscina!"],
    ["photography-camera-tracing", "trace-camera.wav", "Photography", "fr", "fr-FR", "Camera & Photos · Pip Guide", "Facciamo una foto!"],
    ["painting-sketch-tracing", "trace-sketch.wav", "Sketching", "it", "it-IT", "Drawing & Sketch · Pip Guide", "Disegno il paesaggio."],
    ["dancing-rhythm-tracing", "trace-dance.wav", "Dance", "es", "es-ES", "Dance & Rhythm · Pip Guide", "Balliamo insieme!"],
    ["birthday-celebration-tracing", "trace-birthday.wav", "Birthdays", "it", "it-IT", "Birthdays & Wishes · Pip Guide", "Buon compleanno!"],
    ["wedding-toast-tracing", "trace-toast.wav", "Toasts", "fr", "fr-FR", "Toasts & Cheers · Pip Guide", "Salute a tutti!"],
    ["seasons-autumn-tracing", "trace-autumn.wav", "Autumn", "it", "it-IT", "Autumn & Winter · Pip Guide", "Cadono le foglie."],
    ["spring-summer-tracing", "trace-spring.wav", "Spring", "es", "es-ES", "Spring & Summer · Pip Guide", "Fiorisce la primavera!"],
    ["stars-night-tracing", "trace-stars.wav", "Night", "fr", "fr-FR", "Night & Stars · Pip Guide", "Buonanotte!"],
    ["morning-routine-tracing", "trace-morning.wav", "Morning", "it", "it-IT", "Morning Routine · Pip Guide", "Mi sveglio presto."],
    ["evening-relax-tracing", "trace-evening.wav", "Evening", "es", "es-ES", "Evening & Rest · Pip Guide", "Buonasera!"],
    ["office-meetings-tracing", "trace-office.wav", "Office", "gb", "en-GB", "Office & Meetings · Pip Guide", "Vado in ufficio."],
    ["school-classroom-tracing", "trace-school.wav", "School", "fr", "fr-FR", "School & Study · Pip Guide", "In classe oggi."],
    ["science-space-tracing", "trace-science.wav", "Science", "gb", "en-GB", "Science & Space · Pip Guide", "Esploriamo lo spazio!"],
    ["news-media-tracing", "trace-news.wav", "News", "it", "it-IT", "News & Headlines · Pip Guide", "Le notizie di oggi."],
    ["emotions-feelings-tracing", "trace-feelings.wav", "Feelings", "es", "es-ES", "Feelings & Mood · Pip Guide", "Sono molto felice!"],
    ["personality-traits-tracing", "trace-traits.wav", "Traits", "fr", "fr-FR", "Traits & Character · Pip Guide", "Resta coraggioso!"],
    ["adjectives-opposites-tracing", "trace-opposites.wav", "Opposites", "it", "it-IT", "Big & Small · Pip Guide", "Una città grande."],
    ["prepositions-place-tracing", "trace-place.wav", "Prepositions", "es", "es-ES", "In, On & Near · Pip Guide", "Sul tavolo."],
    ["comparisons-more-tracing", "trace-compare.wav", "Comparisons", "fr", "fr-FR", "More & Better · Pip Guide", "Molto più veloce!"],
    ["telling-stories-tracing", "trace-stories.wav", "Stories", "it", "it-IT", "Storytelling · Pip Guide", "C'era una volta..."],
    ["polite-apologies-tracing", "trace-sorry.wav", "Apologies", "es", "es-ES", "Apologies & Thanks · Pip Guide", "Mi dispiace tanto."],
    ["invitations-plans-tracing", "trace-invite.wav", "Invitations", "fr", "fr-FR", "Invitations · Pip Guide", "Vieni con noi?"],
    ["travel-memories-tracing", "trace-memories.wav", "Memories", "it", "it-IT", "Travel Memories · Pip Guide", "Un viaggio indimenticabile!"],
  ].map(([slug, wav, language, flag, locale, title, phrase]) => ({
    id: slug,
    language,
    flag,
    locale,
    title,
    description: `Animated stroke-order tracing guide for ${language.toLowerCase()} vocabulary with Pip.`,
    video: `/media/${slug}.webm`,
    audio: `/audio/${wav}`,
    phrases: [{ text: phrase, meaning: title }],
  })),
];

function AiVideoCard({ item }: { item: VideoLesson }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [muted, setMuted] = useState(false);

  function syncPlay() {
    const v = videoRef.current;
    const a = audioRef.current;
    if (!v || !a || muted) return;
    a.playbackRate = v.playbackRate;
    a.currentTime = v.currentTime;
    void a.play().catch(() => {});
  }

  function syncPause() {
    audioRef.current?.pause();
  }

  function syncSeek() {
    const v = videoRef.current;
    const a = audioRef.current;
    if (v && a) a.currentTime = v.currentTime;
  }

  function syncRate() {
    const v = videoRef.current;
    const a = audioRef.current;
    if (v && a) a.playbackRate = v.playbackRate;
  }

  return (
    <article className="guide-video-card">
      <div className="guide-video-head">
        <img
          className="tiny-flag"
          src={`/flags/${item.flag}.webp`}
          width="23"
          height="16"
          alt=""
        />
        <span>{item.language}</span>
      </div>
      <h3>{item.title}</h3>
      <p>{item.description}</p>
      <video
        ref={videoRef}
        controls
        playsInline
        preload="metadata"
        aria-label={item.title}
        onPlay={syncPlay}
        onPause={syncPause}
        onSeeked={syncSeek}
        onRateChange={syncRate}
        onEnded={syncPause}
      >
        <source src={item.video} type="video/webm" />
      </video>
      <audio ref={audioRef} src={item.audio} preload="metadata" />
      <div className="guide-video-controls">
        <button
          type="button"
          className="secondary"
          onClick={() => {
            const next = !muted;
            setMuted(next);
            if (next) audioRef.current?.pause();
            else if (videoRef.current && !videoRef.current.paused) syncPlay();
          }}
        >
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}{" "}
          {muted ? "Narration muted" : "AI narration on"}
        </button>
        <small>
          Original Lingovia AI video (Pillow visuals + eSpeak NG narration)
        </small>
      </div>
      <details>
        <summary>Practise phrases from this video</summary>
        <ul className="guide-phrase-list">
          {item.phrases.map((p) => (
            <li key={p.text}>
              <button
                type="button"
                className="text-link"
                onClick={() =>
                  speakText(
                    p.text,
                    p.meaning.includes("Korean") ? "ko-KR" : item.locale,
                    0.85,
                  )
                }
              >
                <Volume2 size={14} /> {p.text}
              </button>{" "}
              <span>— {p.meaning}</span>
            </li>
          ))}
        </ul>
      </details>
    </article>
  );
}

export function GuideVideos() {
  return (
    <div className="guide-video-grid">
      {AI_VIDEOS.map((item) => (
        <AiVideoCard key={item.id} item={item} />
      ))}
    </div>
  );
}
