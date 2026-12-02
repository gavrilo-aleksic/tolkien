/**
 * Silmarilion Indeks - Vanilla JavaScript Aplikacija
 * Bez eksternih biblioteka, potpuno prilagođeno za mobilne uređaje i GitHub Pages.
 */

// Stanje aplikacije
let characters = [];
let characterMap = new Map();
let currentFilter = 'all';
let historyStack = [];
let activeResultIndex = -1;

// Rezervni podaci (omogućavaju rad i pri direktnom otvaranju bez servera / CORS ograničenja)
const EMBEDDED_CHARACTERS = [
  {
    "id": "eru_iluvatar",
    "name": "Eru Iluvatar",
    "name_original": "Eru Ilúvatar",
    "aliases": ["Jedini", "Otac svega"],
    "race": "Tvorac / Bog",
    "house": null,
    "gender": "vanvremenski",
    "father": null,
    "mother": null,
    "spouse": null,
    "children": [],
    "description": "Eru je jedini i vrhovni Tvorac svega što postoji u Tolkinovom univerzumu. Iz svojih misli stvorio je Ainure, sveta božanska bića pre postanka materijalnog sveta. Pred njih je izneo Veliku Muziku kojom je začeta vizija Arde i Eje (Sveta koji jeste). Poslao je Neugasivi plamen u srce Praznine kako bi svet postao stvaran, a ne samo vizija. Samostalno je stvorio Decu Iluvatara — Vilovnjake (Prvorođene) i Ljude (Mlađe), čija sudbina leži isključivo u njegovim rukama. Ljudima je podario smrtnost kao poseban dar, tajnu koju čak ni Valari ne razumeju u potpunosti. Iako retko direktno interveniše, njegova volja vodi sudbinu sveta i ispravlja zlo."
  },
  {
    "id": "manwe",
    "name": "Manve",
    "name_original": "Manwë Súlimo",
    "aliases": ["Sulimo", "Gospodar daha Arde", "Uzvišeni Kralj Arde", "Stariji Kralj"],
    "race": "Vala",
    "house": "Aratari",
    "gender": "muški",
    "father": null,
    "mother": null,
    "spouse": "varda",
    "children": [],
    "description": "Manve je vrhovni vođa Valara i zakoniti vladar čitave Arde. On je Iluvatarov najdraži stvor i Melkorov brat u Eruovim mislima. Njegova oblast su nebo, vetar, vazduh i ptice, a orlovi su njegovi verni glasnici i oči. Stoluje na vrhu najviše planine Tanikvetil u Valinoru, zajedno sa svojom suprugom Vardom. Potpuno je čist od zla i ne može do kraja da pojmi Melkorovu zlobu, zbog čega mu je jednom čak podario pomilovanje. Ipak, njegova mudrost i pravda održavaju red među silama Valinora."
  },
  {
    "id": "varda",
    "name": "Varda",
    "name_original": "Varda Elentári",
    "aliases": ["Elentari", "Gospa od Zvezda", "Tintale", "Elberet Giltonijel"],
    "race": "Vala",
    "house": "Aratari",
    "gender": "ženski",
    "father": null,
    "mother": null,
    "spouse": "manwe",
    "children": [],
    "description": "Varda je kraljica Valara, supruga Manvea i stvoriteljka zvezda. Njena lepota je neopisiva jer u njenom licu sija nebeska svetlost Iluvatara. Melkor se nje najviše plašio i mrzeo ju je više od svih, jer ga je prozrela i odbila još pre stvaranja Arde. Stvorila je nove, sjajnije zvezde kako bi obasjala buđenje Vilovnjaka u Srednjoj zemlji. Zbog toga je Vilovnjaci obožavaju više od svih sila i u pesmama je sa strahopoštovanjem zovu Elberet. Kada boravi pored Manvea na Tanikvetilu, njen sluh je najbistriji u čitavom svetu."
  },
  {
    "id": "ulmo",
    "name": "Ulmo",
    "name_original": "Ulmo",
    "aliases": ["Gospodar voda", "Kralj mora"],
    "race": "Vala",
    "house": "Aratari",
    "gender": "muški",
    "father": null,
    "mother": null,
    "spouse": null,
    "children": [],
    "description": "Ulmo je Gospodar voda i posle Manvea najmoćniji među Valarima. Za razliku od ostalih Valara, retko boravi u Valinoru i nema stalni dvor, već krstari dubinama okeana i rekama. Nikada nije napustio Vilovnjake i Ljude Srednje zemlje, čak ni pod najmračnijom Morgotovom senkom. Kroz žubor voda šalje poruke, savete i proročanstva onima koji umeju da slušaju. Lično je poslao Tuora u skriveni grad Gondolin da upozori kralja Turgona na propast. Zvuk njegovih rogova od belih školjki (Ulumuri) budi neprolaznu čežnju za Morem."
  },
  {
    "id": "aule",
    "name": "Aule",
    "name_original": "Aulë",
    "aliases": ["Kovač", "Tvorac Patuljaka", "Mahal"],
    "race": "Vala",
    "house": "Aratari",
    "gender": "muški",
    "father": null,
    "mother": null,
    "spouse": "javana",
    "children": [],
    "description": "Aule je Vala zadužen za materiju od koje je svet sačinjen, zemaljske dubine, metale i kamenje. Majstor je svih zanata i veština, a njegova dela su oblikovala izgled kopna Arde. Iz nestrpljenja i želje za bićima koja bi podučavao, tajno je stvorio Sedam Otaca Patuljaka. Kada ga je Iluvatar prekorio, ponizno se pokajao i podigao čekić da ih uništi, ali im je Eru udelio milost i udahnuo istinski život. Noldorski vilovnjaci su od njega naučili obradu dragulja i kovaštvo. Njegovi nekadašnji učenici među Majarima bili su Mairon (Sauron) i Kurumo (Saruman)."
  },
  {
    "id": "javana",
    "name": "Javana",
    "name_original": "Yavanna Kementári",
    "aliases": ["Kementari", "Darodavka Plodova"],
    "race": "Vala",
    "house": "Aratari",
    "gender": "ženski",
    "father": null,
    "mother": null,
    "spouse": "aule",
    "children": [],
    "description": "Javana je supruga Aulea i zaštitnica svega što raste iz zemlje, od drevnih šuma do sitne mahovine. Smatra se jednom od najmoćnijih Valijera, zaduženom za bujanje života. Njeno najveće delo bilo je pevanje uz koje su na brdu Ezellohar iznikla Dva Drveta Valinora — Telperion i Laurelin. Kako bi zaštitila šume od nekontrolisane seče i uništenja, izmolila je stvaranje Pastira Drveća, odnosno Enta. Tokom mračnih doba često je posećivala Srednju zemlju lečeći rane koje joj je naneo Melkor."
  },
  {
    "id": "namo_mandos",
    "name": "Namo (Mandos)",
    "name_original": "Námo (Mandos)",
    "aliases": ["Mandos", "Sudija", "Gospodar Kuća Mrtvih"],
    "race": "Vala",
    "house": "Aratari / Feanturi",
    "gender": "muški",
    "father": null,
    "mother": null,
    "spouse": "vaire",
    "children": [],
    "description": "Namo, poznatiji po imenu svojih dvora kao Mandos, jeste čuvar Kuća Mrtvih na krajnjem zapadu Valinora. Zna sudbinu svih stvari koja je zapisana u Iluvatarovoj muzici, osim onoga što je Eru zadržao u tajnosti. Hladan je, strog i nepokolebljiv, a presude izriče samo po Manveovom nalogu. Izrekao je čuvenu Kob Noldora nakon rodoubijanja u Alkvalondeu i njihovog bekstva iz Valinora. Jedini put kada je osetio sažaljenje bilo je kada mu je Lutijena pevala o svojoj i Berenovoj tragičnoj sudbini."
  },
  {
    "id": "niena",
    "name": "Nijena",
    "name_original": "Nienna",
    "aliases": ["Gospa od Suza", "Ona koja tuguje"],
    "race": "Vala",
    "house": "Aratari / Feanturi",
    "gender": "ženski",
    "father": null,
    "mother": null,
    "spouse": null,
    "children": [],
    "description": "Nijena je sestra Mandosa i Irmoa, koja boravi sama na zapadnim obalama Valinora gledajući u Prazninu. Njena suština je tuga, ali njene suze ne donose beznađe već mudrost, saosećanje i snagu duha. Oplakivala je svaku ranu koju je Melkor naneo Ardi tokom stvaranja sveta. Svojim suzama zalivala je Ezellohar i omogućila rađanje Dva Drveta Valinora. Najmudriji među Majarima, Olorin (Gandalf), učio je od nje o strpljenju i milosrđu pre nego što je poslat u Srednju zemlju."
  },
  {
    "id": "orome",
    "name": "Orome",
    "name_original": "Oromë Aldaron",
    "aliases": ["Aldaron", "Aravau", "Gospodar Šuma", "Lovac Valara"],
    "race": "Vala",
    "house": "Aratari",
    "gender": "muški",
    "father": null,
    "mother": null,
    "spouse": "vana",
    "children": [],
    "description": "Orome je siloviti lovac među Valarima, gospodar divljih zveri i nepreglednih šuma. Dok su ostali Valari uglavnom mirovali u Valinoru, on je na svom konju Naharu neustrašivo jahao kroz tminu Srednje zemlje goneći Melkorove nemani. Upravo je on prvi nabasao na Vilovnjake pored jezera Kuivijenon kada su se probudili pod zvezdama. Nazvao ih je Eldarima (Narodom Zvezda) i bio im vodič na Velikom maršu ka Zapadu. Zvuk njegovog roga Valarome ulivao je strah u kosti svim zlim stvorenjima."
  },
  {
    "id": "tulkas",
    "name": "Tulkas",
    "name_original": "Tulkas Astaldo",
    "aliases": ["Astaldo", "Silni", "Rvač"],
    "race": "Vala",
    "house": null,
    "gender": "muški",
    "father": null,
    "mother": null,
    "spouse": "nesa",
    "children": [],
    "description": "Tulkas, zvan Astaldo Hrabri, poslednji je od Valara koji je stupio u Ardu kako bi doneo prevagu u ratu protiv Melkora. Ne koristi oružje niti jaše konja jer je brži i jači od bilo kog stvora, a bori se golim rukama. Uvek se radosno smeje, kako u nadmetanjima tako i usred najžešćeg okršaja. Lično se rvao sa Melkorom, oborio ga na tlo i okovao lancem Angainorom tokom Opsade Utumna. Nije sklon dugim većanjima, ali je neustrašiv prijatelj i stub odbrane protiv sila tame."
  },
  {
    "id": "melkor",
    "name": "Melkor (Morgot)",
    "name_original": "Melkor (Morgoth Bauglir)",
    "aliases": ["Morgot", "Crni Neprijatelj", "Bauglir", "Mračni Gospodar"],
    "race": "Pali Vala",
    "house": null,
    "gender": "muški",
    "father": null,
    "mother": null,
    "spouse": null,
    "children": [],
    "description": "Melkor je bio najobdareniji i najmoćniji među silama koje su sišle u svet, sa udelom u svim darovima ostalih božanskih sila. Tokom Velike Muzike počeo je da unosi sopstvenu neskladnu temu želeći da nadvlada Erua i zagospodari novim bićima. U Ardi je rušio sve što su drugi Valari gradili, uništio Prve Svetiljke i posejao seme zla u svaku tvorevinu. Sa paukolikom Ungolijantom uništio je Dva Drveta Valinora, ubio kralja Finvea i oteo dragulje Silmarile. Feanor ga je prokleo imenom Morgot ('Crni Neprijatelj Sveta'), pod kojim je sejao teror u Belerijandu iz tvrđave Angband. Nakon Rata Besnih, zbačen je i proteran kroz Vrata Noći u Večnu Prazninu."
  },
  {
    "id": "mairon_sauron",
    "name": "Sauron (Mairon)",
    "name_original": "Sauron (Mairon)",
    "aliases": ["Mairon", "Gortaur", "Gospodar Prstenova", "Mračni Gospodar"],
    "race": "Pali Maja",
    "house": "Nekada Auleov narod",
    "gender": "muški",
    "father": null,
    "mother": null,
    "spouse": null,
    "children": [],
    "description": "Prvobitno Maja po imenu Mairon u službi kovača Aulea, bio je posvećen poretku, preciznosti i savršenstvu zanata. Zaveo ga je Melkor obećanjem moći i bržeg preuređenja sveta, postavši njegov najsposobniji i najverniji vojskovođa. U Prvom dobu zapovedao je zloglasnom tvrđavom Tol-in-Gaurhot (Ostrvo Vukodlaka) gde je zarobio Berena i Finroda Felagunda. Nakon Morgotovog pada, preuzeo je zvanje novog Mračnog Gospodara u Mordoru. U Drugom dobu prevario je vilovnjačke kovače Eregiona i iskovao Jedinstveni Prsten kako bi zagospodario svetom. Konačno je uništen tek krajem Trećeg doba kada je Prsten bačen u vatru Planine Usuda."
  },
  {
    "id": "melijana",
    "name": "Melijana",
    "name_original": "Melian",
    "aliases": ["Gospa Melijana", "Kraljica Dorijata"],
    "race": "Maja",
    "house": "Narod Estin i Lorijenov",
    "gender": "ženski",
    "father": null,
    "mother": null,
    "spouse": "tingol",
    "children": ["lutijena"],
    "description": "Melijana je Maja izuzetne lepote i mudrosti koja je u Valinoru služila Vanu i Este i pevala u Lorijenskim vrtovima. Dolaskom u Srednju zemlju, u šumi Nan Elmot opčinila je vilovnjačkog kralja Elvea (Tingola) svojom pesmom. Njih dvoje su osnovali skriveno kraljevstvo Dorijat, gde je uspostavila 'Melijanin Pojas' — neprobojnu magijsku barijeru protiv zlih sila. Iz njihovog braka rođena je Lutijena, najlepša među svom decom Arde. Melijana je jedina među Majarima koja se udala za nekog od Iluvatarove dece i unela božansku lozu među Vilovnjake i Ljude. Nakon Tingolove pogibije i pada Dorijata, vratila se u Valinor skrhana tugom."
  },
  {
    "id": "eonve",
    "name": "Eonve",
    "name_original": "Eönwë",
    "aliases": ["Manveov štitonoša", "Gospodar Zapadne Vojske"],
    "race": "Maja",
    "house": "Manveov narod",
    "gender": "muški",
    "father": null,
    "mother": null,
    "spouse": null,
    "children": [],
    "description": "Eonve je glavni glasnik i štitonoša Uzvišenog Kralja Manvea, smatran najboljim ratnikom i oružarem u čitavoj Ardi. Kada su Valari uslišili Earendilovu molbu za pomoć, Eonve je predvodio silnu vojsku Zapada u Ratu Besnih protiv Morgota. Njegov glas je bio toliko moćan da je odjekivao poput ratnih truba preko celog Belerijanda. Nakon sloma Angbanda, oduzeo je preostala dva Silmarila iz Morgotove gvozdene krune i čuvao ih u svom logoru. Primio je i pokajanog Saurona na predaju, uputivši ga da se vrati u Aman na presudu pred Valarima."
  },
  {
    "id": "ose",
    "name": "Ose",
    "name_original": "Ossë",
    "aliases": ["Gospodar Priobalnih Voda"],
    "race": "Maja",
    "house": "Ulmov narod",
    "gender": "muški",
    "father": null,
    "mother": null,
    "spouse": "uinen",
    "children": [],
    "description": "Ose je Maja u službi Ulma koji upravlja morima, talasima i priobaljem Srednje zemlje. Njegova narav je divlja, buntovna i sklona nepredvidivim olujama, zbog čega su ga se mornari oduvek plašili. U pradavna vremena Melkor je pokušao da ga privoli sebi obećavajući mu gospodstvo nad svim vodama, ali ga je supruga Uinen obuzdala. Razvio je duboko prijateljstvo sa Vilovnjacima Telerima na obalama Belerijanda, učeći ih brodogradnji i pesmama vetra. Iako odan Ulmu, njegova plahovita priroda povremeno i dalje izaziva nemire na morskim pučinama."
  },
  {
    "id": "uinen",
    "name": "Uinen",
    "name_original": "Uinen",
    "aliases": ["Gospa Mora"],
    "race": "Maja",
    "house": "Ulmov narod",
    "gender": "ženski",
    "father": null,
    "mother": null,
    "spouse": "ose",
    "children": [],
    "description": "Uinen je Maja i supruga Osea, čije se smirujuće prisustvo oseća u morskim strujama i bićima morskih dubina. Za razliku od svog burnog muža, ona donosi spokoj i smiruje talase koje Ose uzburka. Mornari i Numenorejci su joj se molili za mirno more, poštujući je kao svoju zaštitnicu. Volela je Vilovnjake Telere i gorko je plakala kada su Noldori izvršili pokolj nad njima u luci Alkvalonde. Zbog njenih suza i gneva mora, mnogi noldorski brodovi potonuli su u buri na putu ka Srednjoj zemlji."
  },
  {
    "id": "ingve",
    "name": "Ingve",
    "name_original": "Ingwë",
    "aliases": ["Uzvišeni Kralj Vilovnjaka", "Gospodar Vanjara"],
    "race": "Vilovnjak (Vanjar)",
    "house": "Kuća Ingveova",
    "gender": "muški",
    "father": null,
    "mother": null,
    "spouse": null,
    "children": [],
    "description": "Ingve je bio predvodnik Vanjara (Plavokosih Vilovnjaka) i priznat je kao Uzvišeni Kralj svih Vilovnjaka na svetu. Bio je jedan od trojice poslanika koje je Orome poveo u Valinor kako bi se uverili u lepotu Drveća pre polaska čitavog naroda. Nakon dolaska na Zapad, nastanio se podno planine Tanikvetil blizu samog Manvea, koga je neizmerno poštovao. On i njegov narod nikada se nisu vratili u Srednju zemlju niti su učestvovali u pobunama Noldora. Smatra se najmudrijim i najuglednijim od svih vilovnjačkih prvaka prvog naraštaja."
  },
  {
    "id": "finve",
    "name": "Finve",
    "name_original": "Finwë",
    "aliases": ["Uzvišeni Kralj Noldora"],
    "race": "Vilovnjak (Noldor)",
    "house": "Kuća Finveova",
    "gender": "muški",
    "father": null,
    "mother": null,
    "spouse": "mirijela",
    "children": ["feanor", "fingolfin", "finarfin"],
    "description": "Finve je bio vođa i prvi Uzvišeni Kralj Noldora (Dubokoumnih Vilovnjaka) koga je narod pratio na Velikom putovanju u Valinor. Sa prvom suprugom Mirijelom dobio je sina Feanora, najvećeg vilovnjačkog tvorca i kovača Silmarila. Nakon što je iscrpljena Mirijela zauvek usnula u Lorijenu, Finve se uz odobrenje Valara oženio Indisom iz roda Vanjara, dobivši Fingolfina i Finarfina. Taj drugi brak uneo je razdor i ljubomoru u porodicu, mada je Finve neizmerno voleo svog prvenca. Ubio ga je lično Melkor na kapiji utvrđenja Forminos prilikom krađe Silmarila, što je bila prva krv prolivena u Valinoru."
  },
  {
    "id": "tingol",
    "name": "Elu Tingol",
    "name_original": "Elu Thingol (Elwë Singollo)",
    "aliases": ["Elve", "Elve Singolo", "Sivi Plašt", "Kralj Dorijata", "Uzvišeni Kralj Sindara"],
    "race": "Vilovnjak (Sindar)",
    "house": "Kuća Tingolova",
    "gender": "muški",
    "father": null,
    "mother": null,
    "spouse": "melijana",
    "children": ["lutijena"],
    "description": "Elve, u Belerijandu kasnije opštepoznat kao Elu Tingol, bio je kralj Telerija koji je predvodio svoj narod na maršu ka Zapadu. U začaranoj šumi Nan Elmot opčinila ga je pesma Maje Melijane, te je proveo vekove nepomičan gledajući u njene oči dok su mnogi saputnici nastavili put. Sa Melijanom se venčao i osnovao zaštićeno šumsko kraljevstvo Dorijat, postavši kralj Sindara (Sivih Vilovnjaka). Bio je najviši od svih Vilovnjaka i jedini Sindar koji je lično video svetlost Drveća pre dolaska tame. Zbog ponosa je postavio Berenu naizgled nemoguć zadatak da mu donese Silmaril za ruku ćerke Lutijene. Taj Silmaril postao je kletva njegovog kraljevstva, a sam Tingol je na kraju ubijen od strane patuljaka kovača iz Nogroda u sopstvenim riznicama."
  },
  {
    "id": "olve",
    "name": "Olve",
    "name_original": "Olwë",
    "aliases": ["Kralj Alkvalondea", "Gospodar Telerija u Amanu"],
    "race": "Vilovnjak (Teleri)",
    "house": "Kuća Olveova",
    "gender": "muški",
    "father": null,
    "mother": null,
    "spouse": null,
    "children": ["earvena"],
    "description": "Olve je mlađi brat Elu Tingola (Elvea) koji je preuzeo vođstvo nad Telerima nakon što je njegov brat misteriozno nestao u šumama Belerijanda. Doveo je svoj narod preko Velikog Mora do obala Eldamara, gde su sagradili prelepu labudovu luku Alkvalonde. Njegovi podanici postali su vrhunski graditelji belih jedrenjaka i ronioci za biserima podučeni od Osea. Kada je Feanor zahtevao njihove brodove radi progona Morgota, Olve je to dostojanstveno i nepokolebljivo odbio. Njegovo odbijanje dovelo je do Prvog Rodoubijanja, kada su Noldori mačevima napali nenaoružane Vilovnjake Telere u luci. Njegova kćerka Earvena udala se za Finarfina, povezujući dve kraljevske loze."
  }
];

// DOM Elementi
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search-btn');
const filterPills = document.getElementById('filter-pills');
const searchResults = document.getElementById('search-results');
const emptyState = document.getElementById('empty-state');
const characterCard = document.getElementById('character-card');
const quickChipsContainer = document.getElementById('quick-chips');
const closeCardBtn = document.getElementById('close-card-btn');
const backNavBtn = document.getElementById('back-nav-btn');
const historyTrail = document.getElementById('history-trail');

// Card elementi
const charNameEl = document.getElementById('char-name');
const charOriginalNameEl = document.getElementById('char-original-name');
const badgeRaceEl = document.getElementById('badge-race');
const badgeHouseEl = document.getElementById('badge-house');
const badgeGenderEl = document.getElementById('badge-gender');
const charAliasesEl = document.getElementById('char-aliases');
const charAliasesSection = document.getElementById('char-aliases-section');
const charFatherEl = document.getElementById('char-father');
const charMotherEl = document.getElementById('char-mother');
const charSpouseEl = document.getElementById('char-spouse');
const charChildrenEl = document.getElementById('char-children');
const charDescriptionEl = document.getElementById('char-description');

// Pomoćna funkcija za normalizaciju teksta (pretraga bez obzira na dijakritike/velika slova)
function normalizeString(str) {
  if (!str) return '';
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'dj')
    .replace(/č/g, 'c')
    .replace(/ć/g, 'c')
    .replace(/š/g, 's')
    .replace(/ž/g, 'z')
    .trim();
}

// Inicijalizacija i učitavanje podataka
async function initApp() {
  try {
    const response = await fetch('./characters.json');
    if (!response.ok) {
      throw new Error(`HTTP greška: ${response.status}`);
    }
    characters = await response.json();
  } catch (error) {
    console.warn('Učitavanje preko fetch() nije uspelo (verovatno lokalni file:// protokol). Učitavam ugrađene podatke...', error);
    // Rezervni podaci za lokalno otvaranje bez lokalnog servera
    characters = EMBEDDED_CHARACTERS;
  }

  // Izgradi Mapu po ID-ju za instant pristup O(1)
  characters.forEach(char => {
    characterMap.set(char.id, char);
  });

  setupEventListeners();
  renderQuickChips();

  // Proveri da li postoji URL hash (npr. #tingol ili #manwe)
  const hashId = window.location.hash.replace('#', '');
  if (hashId && characterMap.has(hashId)) {
    showCharacter(hashId, false);
  }
}

// Brzi predlozi na početnom ekranu
function renderQuickChips() {
  const suggestedIds = ['manwe', 'ulmo', 'tingol', 'melijana', 'mairon_sauron', 'finve', 'tulkas'];
  quickChipsContainer.innerHTML = '';

  suggestedIds.forEach(id => {
    const char = characterMap.get(id);
    if (char) {
      const btn = document.createElement('button');
      btn.className = 'chip-btn';
      btn.textContent = char.name;
      btn.addEventListener('click', () => {
        showCharacter(char.id);
      });
      quickChipsContainer.appendChild(btn);
    }
  });
}

// Podešavanje Event Listenera
function setupEventListeners() {
  // Pretraga unos
  searchInput.addEventListener('input', handleSearchInput);
  searchInput.addEventListener('keydown', handleSearchKeydown);

  // Očisti pretragu
  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    clearSearchBtn.hidden = true;
    searchResults.hidden = true;
    searchInput.focus();
  });

  // Filter dugmad
  filterPills.addEventListener('click', (e) => {
    const pill = e.target.closest('.pill');
    if (!pill) return;

    document.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    currentFilter = pill.dataset.filter;

    // Ponovo osveži pretragu ako ima unosa
    if (searchInput.value.trim().length > 0) {
      performSearch(searchInput.value.trim());
    }
  });

  // Zatvaranje kartice lika
  closeCardBtn.addEventListener('click', () => {
    characterCard.hidden = true;
    emptyState.hidden = false;
    historyStack = [];
    updateHistoryUI();
    window.location.hash = '';
  });

  // Dugme nazad u istoriji pregleda
  backNavBtn.addEventListener('click', () => {
    if (historyStack.length > 1) {
      historyStack.pop(); // Ukloni trenutnog
      const previousId = historyStack[historyStack.length - 1];
      showCharacter(previousId, false);
    }
  });

  // Klik van padajuće pretrage zatvara rezultate
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-section')) {
      searchResults.hidden = true;
    }
  });

  // Reagovanje na promenu browser History / Hash
  window.addEventListener('hashchange', () => {
    const hashId = window.location.hash.replace('#', '');
    if (hashId && characterMap.has(hashId)) {
      showCharacter(hashId, false);
    } else if (!hashId) {
      characterCard.hidden = true;
      emptyState.hidden = false;
    }
  });
}

// Logika pretrage
function handleSearchInput(e) {
  const query = e.target.value.trim();
  clearSearchBtn.hidden = query.length === 0;

  if (query.length === 0) {
    searchResults.hidden = true;
    activeResultIndex = -1;
    return;
  }

  performSearch(query);
}

function performSearch(query) {
  const normalizedQuery = normalizeString(query);

  let matches = characters.filter(char => {
    // Provera filtera kategorije
    if (currentFilter !== 'all') {
      if (!char.race.toLowerCase().includes(currentFilter.toLowerCase())) {
        return false;
      }
    }

    // Provera imena
    if (normalizeString(char.name).includes(normalizedQuery)) return true;
    if (normalizeString(char.name_original).includes(normalizedQuery)) return true;

    // Provera alijasa
    if (char.aliases && char.aliases.some(alias => normalizeString(alias).includes(normalizedQuery))) {
      return true;
    }

    return false;
  });

  // Ograniči na najviše 8 rezultata da nema skrolovanja
  const topMatches = matches.slice(0, 8);
  renderSearchResults(topMatches);
}

function renderSearchResults(results) {
  activeResultIndex = -1;
  searchResults.innerHTML = '';

  if (results.length === 0) {
    searchResults.innerHTML = '<div class="no-results-msg">Nema pronađenih likova za uneti pojam.</div>';
    searchResults.hidden = false;
    return;
  }

  results.forEach((char, index) => {
    const item = document.createElement('div');
    item.className = 'search-result-item';
    item.dataset.id = char.id;
    item.dataset.index = index;

    item.innerHTML = `
      <div class="result-main">
        <span class="result-name">${char.name}</span>
        <span class="result-sub">${char.name_original}</span>
      </div>
      <span class="result-badge">${char.race}</span>
    `;

    item.addEventListener('click', () => {
      showCharacter(char.id);
      searchResults.hidden = true;
      searchInput.value = '';
      clearSearchBtn.hidden = true;
    });

    searchResults.appendChild(item);
  });

  searchResults.hidden = false;
}

// Navigacija strelicama kroz pretragu
function handleSearchKeydown(e) {
  const items = searchResults.querySelectorAll('.search-result-item');
  if (items.length === 0 || searchResults.hidden) {
    if (e.key === 'Enter' && searchInput.value.trim().length > 0) {
      // Ako pritisne enter i nema menija, probaj prvi direktan pogodak
      const query = normalizeString(searchInput.value.trim());
      const exact = characters.find(c => normalizeString(c.name) === query || normalizeString(c.name_original) === query);
      if (exact) {
        showCharacter(exact.id);
        searchResults.hidden = true;
      }
    }
    return;
  }

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    activeResultIndex = (activeResultIndex + 1) % items.length;
    highlightResultItem(items);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    activeResultIndex = (activeResultIndex - 1 + items.length) % items.length;
    highlightResultItem(items);
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (activeResultIndex >= 0 && activeResultIndex < items.length) {
      items[activeResultIndex].click();
    } else if (items.length > 0) {
      items[0].click();
    }
  } else if (e.key === 'Escape') {
    searchResults.hidden = true;
  }
}

function highlightResultItem(items) {
  items.forEach((item, idx) => {
    if (idx === activeResultIndex) {
      item.classList.add('highlighted');
      item.scrollIntoView({ block: 'nearest' });
    } else {
      item.classList.remove('highlighted');
    }
  });
}

// Prikaz detalja karaktera
function showCharacter(charId, pushToHistory = true) {
  const char = characterMap.get(charId);
  if (!char) return;

  // Istorija kretanja
  if (pushToHistory) {
    if (historyStack[historyStack.length - 1] !== charId) {
      historyStack.push(charId);
    }
  } else if (historyStack.length === 0) {
    historyStack.push(charId);
  }
  updateHistoryUI();

  // Ažuriraj URL hash za direktne linkove i deljenje
  window.location.hash = char.id;

  // Imena
  charNameEl.textContent = char.name;
  charOriginalNameEl.textContent = char.name_original || '';

  // Oznake
  badgeRaceEl.textContent = char.race || 'Nepoznato';
  badgeRaceEl.className = 'badge badge-race ' + getRaceClass(char.race);

  if (char.house) {
    badgeHouseEl.textContent = char.house;
    badgeHouseEl.hidden = false;
  } else {
    badgeHouseEl.hidden = true;
  }

  badgeGenderEl.textContent = char.gender || 'nepoznato';

  // Alijasi
  if (char.aliases && char.aliases.length > 0) {
    charAliasesEl.innerHTML = char.aliases
      .map(alias => `<span class="alias-tag">${alias}</span>`)
      .join('');
    charAliasesSection.hidden = false;
  } else {
    charAliasesSection.hidden = true;
  }

  // Rodbinski linkovi
  renderFamilyNode(charFatherEl, char.father);
  renderFamilyNode(charMotherEl, char.mother);
  renderFamilyNode(charSpouseEl, char.spouse);
  renderChildrenList(charChildrenEl, char.children);

  // Opis
  charDescriptionEl.textContent = char.description || 'Nema dostupnog opisa.';

  // Prikaz kartice
  emptyState.hidden = true;
  characterCard.hidden = false;

  // Fokus i skrolovanje do vrha kartice na mobilnom
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function getRaceClass(race) {
  if (!race) return '';
  const r = race.toLowerCase();
  if (r.includes('pali')) return 'pali';
  if (r.includes('vala')) return 'vala';
  if (r.includes('maja')) return 'maja';
  if (r.includes('vilovnjak')) return 'vilovnjak';
  return '';
}

// Prikaz pojedinačnog rođaka (otac/majka/supružnik) sa klikabilnim linkom
function renderFamilyNode(container, relativeId) {
  if (!relativeId) {
    container.innerHTML = '<span style="color: var(--text-muted);">-</span>';
    return;
  }

  const relative = characterMap.get(relativeId);
  if (relative) {
    const btn = document.createElement('button');
    btn.className = 'node-link';
    btn.textContent = relative.name;
    btn.title = `Pogledaj profil: ${relative.name}`;
    btn.addEventListener('click', () => {
      showCharacter(relative.id);
    });
    container.innerHTML = '';
    container.appendChild(btn);
  } else {
    // Lik još uvek nije dodat u bazu (npr. u sledećem paketu unosa)
    const formattedName = formatIdToName(relativeId);
    container.innerHTML = `<span class="node-link-unloaded">${formattedName} <small style="font-size:0.75rem; color:var(--text-muted);">(uskoro)</small></span>`;
  }
}

// Prikaz dece
function renderChildrenList(container, childrenIds) {
  if (!childrenIds || childrenIds.length === 0) {
    container.innerHTML = '<span style="color: var(--text-muted);">-</span>';
    return;
  }

  container.innerHTML = '';
  childrenIds.forEach(childId => {
    const child = characterMap.get(childId);
    if (child) {
      const btn = document.createElement('button');
      btn.className = 'child-chip';
      btn.textContent = child.name;
      btn.addEventListener('click', () => {
        showCharacter(child.id);
      });
      container.appendChild(btn);
    } else {
      const span = document.createElement('span');
      span.className = 'child-chip node-link-unloaded';
      span.innerHTML = `${formatIdToName(childId)} <small style="font-size:0.75rem; color:var(--text-muted);">(uskoro)</small>`;
      container.appendChild(span);
    }
  });
}

// Pomoćna funkcija za formatiranje ID-ja u lepo ime kada lik još nije u bazi
function formatIdToName(id) {
  if (!id) return '';
  const customMap = {
    'lutijena': 'Lutijena (Lúthien)',
    'mirijela': 'Mirijela Serinde (Míriel)',
    'feanor': 'Feanor (Fëanor)',
    'fingolfin': 'Fingolfin',
    'finarfin': 'Finarfin',
    'earvena': 'Earvena (Eärwen)',
    'vaire': 'Vaire Tkalja (Vairë)',
    'vana': 'Vana Večno-mlada (Vána)',
    'nesa': 'Nesa Igračica (Nessa)',
    'earendil': 'Earendil Moreplovac'
  };

  if (customMap[id]) return customMap[id];
  return id.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
}

// Ažuriranje navigacije / prethodnih poseta
function updateHistoryUI() {
  if (historyStack.length > 1) {
    backNavBtn.hidden = false;
    historyTrail.textContent = `Pregledano likova: ${historyStack.length}`;
  } else {
    backNavBtn.hidden = true;
    historyTrail.textContent = '';
  }
}

// Pokretanje
document.addEventListener('DOMContentLoaded', initApp);
