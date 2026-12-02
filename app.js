/**
 * Silmarilion Indeks - Senior Frontend Arhitektura
 * Čist Vanilla JavaScript (ES6+), modularan i potpuno prilagođen mobilnim i desktop uređajima.
 * Upravljanje stanjem bazirano na URLSearchParams (char, inspect) za podršku pregledača (Back/Forward).
 */

(function () {
  'use strict';

  // =========================================================================
  // 1. REČNIK ENTITETA I GRAMATIČKIH OBLIKA ZA AUTOMATSKO LINKOVANJE U OPISU
  // =========================================================================
  const ENTITY_PATTERNS = [
    // Višerečni termini (moraju biti pre jednorečnih)
    { pattern: /\b(Eru\s+Ilúvatar[a-z]*|Eru\s+Iluvatar[a-z]*)\b/gi, id: 'eru_iluvatar' },
    { pattern: /\b(Elu\s+Thingol[a-z]*|Elu\s+Tingol[a-z]*)\b/gi, id: 'tingol' },
    { pattern: /\b(Finrod[a-z]*\s+Felagund[a-z]*)\b/gi, id: 'finrod' },
    { pattern: /\b(Dva\s+Drveta)\b/gi, id: 'dva_drveta' },

    // Ainuri - Valari
    { pattern: /\b(Iluvatar[a-z]*|Eru[a-z]*)\b/gi, id: 'eru_iluvatar' },
    { pattern: /\b(Manve[a-z]*|Manwë[a-z]*|Súlimo|Sulimo)\b/gi, id: 'manwe' },
    { pattern: /\b(Vard[aeiou]|Elentári|Elberet)\b/gi, id: 'varda' },
    { pattern: /\b(Ulm[a-z]*)\b/gi, id: 'ulmo' },
    { pattern: /\b(Aulë[a-z]*|Aule[a-z]*)\b/gi, id: 'aule' },
    { pattern: /\b(Yavann[a-z]*|Javan[aeiou]|Kementári)\b/gi, id: 'javana' },
    { pattern: /\b(Mandos[a-z]*|Nám[a-z]*|Namo[a-z]*)\b/gi, id: 'namo_mandos' },
    { pattern: /\b(Nienn[a-z]*|Nijen[aeiou])\b/gi, id: 'niena' },
    { pattern: /\b(Oromë[a-z]*|Orom[a-z]*|Aldaron)\b/gi, id: 'orome' },
    { pattern: /\b(Tulkas[a-z]*|Astaldo)\b/gi, id: 'tulkas' },
    { pattern: /\b(Melkor[a-z]*|Morgoth[a-z]*|Morgot[a-z]*|Bauglir)\b/gi, id: 'melkor' },

    // Ainuri - Majari
    { pattern: /\b(Sauron[a-z]*|Mairon[a-z]*|Gorthaur[a-z]*|Gortaur[a-z]*)\b/gi, id: 'mairon_sauron' },
    { pattern: /\b(Melian[a-z]*|Melijan[aeiou])\b/gi, id: 'melijana' },
    { pattern: /\b(Eönwë[a-z]*|Eonve[a-z]*)\b/gi, id: 'eonve' },
    { pattern: /\b(Ossë[a-z]*|Ose[a-z]*)\b/gi, id: 'ose' },
    { pattern: /\b(Uinen[a-z]*)\b/gi, id: 'uinen' },
    { pattern: /\b(Olorin[a-z]*|Gandalf[a-z]*)\b/gi, id: 'olorin' },

    // Vilovnjaci prvaci i kraljevi
    { pattern: /\b(Ingwë[a-z]*|Ingve[a-z]*)\b/gi, id: 'ingve' },
    { pattern: /\b(Finwë[a-z]*|Finve[a-z]*)\b/gi, id: 'finve' },
    { pattern: /\b(Thingol[a-z]*|Tingol[a-z]*|Elwë[a-z]*|Elve[a-z]*)\b/gi, id: 'tingol' },
    { pattern: /\b(Olwë[a-z]*|Olve[a-z]*)\b/gi, id: 'olve' },
    { pattern: /\b(Fëanor[a-z]*|Feanor[a-z]*)\b/gi, id: 'feanor' },
    { pattern: /\b(Fingolfin[a-z]*)\b/gi, id: 'fingolfin' },
    { pattern: /\b(Finarfin[a-z]*)\b/gi, id: 'finarfin' },
    { pattern: /\b(Turgon[a-z]*)\b/gi, id: 'turgon' },
    { pattern: /\b(Lúthien[a-z]*|Lutijen[aeiou])\b/gi, id: 'lutijena' },
    { pattern: /\b(Beren[a-z]*)\b/gi, id: 'beren' },
    { pattern: /\b(Tuor[a-z]*)\b/gi, id: 'tuor' },
    { pattern: /\b(Eärendil[a-z]*|Earendil[a-z]*)\b/gi, id: 'earendil' },
    { pattern: /\b(Ungoliant[a-z]*|Ungolijant[a-z]*)\b/gi, id: 'ungolijant' }
  ];

  // =========================================================================
  // 2. REZERVNA BAZA (GARANTUJE OFFLINE RAD BEZ CORS OGRANIČENJA NA FILE://)
  // =========================================================================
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

  // Mapiranje neobrađenih ID-jeva u lepa imena (za entitete koji slede u narednim paketima)
  const UPCOMING_ENTITIES = {
    'lutijena': { name: 'Lutijena', name_original: 'Lúthien Tinúviel', race: 'Vilovnjak / Polu-Maja', description: 'Kći Elu Tingola i Melijane, najlepša među svom Decom Iluvatara. Njena ljubav sa smrtnikom Berenom i otimanje Silmarila iz krune Morgota srž su predanja Prvog doba.' },
    'beren': { name: 'Beren', name_original: 'Beren Erchamion', race: 'Čovek (Kuća Beorova)', description: 'Sin Barahirov, smrtni junak koji je ispunio Tingolov zadatak i uzeo Silmaril iz Angbanda. Prvi Čovek koji se oženio Vilovnjakinjom.' },
    'feanor': { name: 'Feanor', name_original: 'Fëanor Curufinwë', race: 'Vilovnjak (Noldor)', description: 'Sin Finvea i Mirijele, najveći kovač i umetnik među Vilovnjacima. Stvorio je tri Silmarila i podstakao pobunu i egzodus Noldora iz Valinora.' },
    'fingolfin': { name: 'Fingolfin', name_original: 'Fingolfin', race: 'Vilovnjak (Noldor)', description: 'Drugi Finveov sin, brat Feanora i Finarfina. Uzvišeni Kralj Noldora u Belerijandu koji je lično izazvao Morgota na dvoboj pred kapijama Angbanda.' },
    'finarfin': { name: 'Finarfin', name_original: 'Finarfin', race: 'Vilovnjak (Noldor)', description: 'Najmlađi Finveov sin, zlatokos po majci Indisi. Otac Galadrijele i Finroda. Ostao je u Amanu da vlada preostalim Noldorima nakon pobune.' },
    'turgon': { name: 'Turgon', name_original: 'Turgon', race: 'Vilovnjak (Noldor)', description: 'Fingolfinov sin, osnivač i Uzvišeni Kralj skrivenog grada Gondolina. Otac Idrile Kelebrindal i deda Earendila Moreplovca.' },
    'finrod': { name: 'Finrod Felagund', name_original: 'Finrod Felagund', race: 'Vilovnjak (Noldor)', description: 'Najstariji Finarfinov sin, kralj Nargotronda. Zbog zakletve Barahiru žrtvovao je život spasavajući Berena u tamnicama Tol-in-Gaurhota.' },
    'tuor': { name: 'Tuor', name_original: 'Tuor Eladar', race: 'Čovek (Kuća Hadorova)', description: 'Sin Huorov, Ulmov izaslanik u Gondolin. Suprug Idrile i otac Earendila Moreplovca.' },
    'earendil': { name: 'Earendil', name_original: 'Eärendil', race: 'Polu-vilovnjak', description: 'Sin Tuora i Idrile. Preplovio je Zapadno more noseći Silmaril kako bi izmolio pomoć Valara protiv Morgota. Njegova lađa Vingilot sija kao zvezda nade.' },
    'ungolijant': { name: 'Ungolijant', name_original: 'Ungoliant', race: 'Iskonska tmina / Pauk', description: 'Mračno biće iz Praznine u obliku džinovskog pauka. U savezu sa Melkorom isisala je sok i svetlost Dva Drveta Valinora.' },
    'mirijela': { name: 'Mirijela Serinde', name_original: 'Míriel Þerindë', race: 'Vilovnjak (Noldor)', description: 'Prva supruga Finvea i majka Feanora. Isrpljena rađanjem Feanora, legla je na počinak u Lorijenu i napustila telo.' },
    'indis': { name: 'Indis', name_original: 'Indis', race: 'Vilovnjak (Vanjar)', description: 'Druga supruga Finvea nakon Mirijeline smrti, majka Fingolfina i Finarfina.' },
    'vaire': { name: 'Vaire', name_original: 'Vairë Tkalja', race: 'Vala', description: 'Supruga Mandosa koja tka priče o svemu što se zbilo u vremenu i njima ukrašava dvorane Kuća Mrtvih.' },
    'vana': { name: 'Vana', name_original: 'Vána Večno-mlada', race: 'Vala', description: 'Mlađa sestra Javane i supruga Oromea. Gde god ona kroči cveće cveta i ptice pevaju.' },
    'nesa': { name: 'Nesa', name_original: 'Nessa Igračica', race: 'Vala', description: 'Sestra Oromea i supruga Tulkasa, čuvena po hitrini i plesu na zelenim travnjacima Valinora.' },
    'earvena': { name: 'Earvena', name_original: 'Eärwen', race: 'Vilovnjak (Teleri)', description: 'Kći Olvea iz Alkvalondea, supruga Finarfina i majka Galadrijele i Finroda.' },
    'olorin': { name: 'Olorin (Gandalf)', name_original: 'Olórin', race: 'Maja', description: 'Najmudriji od Majara, učenik Nijene i Manvea. U Trećem dobu poslat u Srednju zemlju kao čarobnjak Gandalf Sivi.' }
  ];

  // =========================================================================
  // 3. STANJE APLIKACIJE (STATE MANAGEMENT)
  // =========================================================================
  const state = {
    characters: [],
    characterMap: new Map(),
    currentFilter: 'all',
    selectedCharId: null,
    inspectedEntityId: null
  };

  // DOM Reference
  const DOM = {
    searchInput: document.getElementById('search-input'),
    clearSearchBtn: document.getElementById('clear-search-btn'),
    filterPills: document.getElementById('filter-pills'),
    searchResults: document.getElementById('search-results'),
    emptyState: document.getElementById('empty-state'),
    quickChips: document.getElementById('quick-chips'),

    // Glavna kartica
    characterCard: document.getElementById('character-card'),
    closeCardBtn: document.getElementById('close-card-btn'),
    charName: document.getElementById('char-name'),
    charOriginalName: document.getElementById('char-original-name'),
    charBadges: document.getElementById('char-badges'),
    badgeRace: document.getElementById('badge-race'),
    badgeHouse: document.getElementById('badge-house'),
    badgeGender: document.getElementById('badge-gender'),
    charAliasesSection: document.getElementById('char-aliases-section'),
    charAliases: document.getElementById('char-aliases'),

    // Rodbina
    charFather: document.getElementById('char-father'),
    charMother: document.getElementById('char-mother'),
    charSpouse: document.getElementById('char-spouse'),
    charChildren: document.getElementById('char-children'),
    famFatherWrap: document.getElementById('fam-father-wrap'),
    famMotherWrap: document.getElementById('fam-mother-wrap'),
    famSpouseWrap: document.getElementById('fam-spouse-wrap'),
    famChildrenWrap: document.getElementById('fam-children-wrap'),

    charDescription: document.getElementById('char-description'),
    backNavBtn: document.getElementById('back-nav-btn'),

    // Desni panel (Drawer)
    sidePanel: document.getElementById('side-panel'),
    sidePanelBackdrop: document.getElementById('side-panel-backdrop'),
    sidePanelCloseBtn: document.getElementById('side-panel-close-btn'),
    panelCharName: document.getElementById('panel-char-name'),
    panelCharOriginalName: document.getElementById('panel-char-original-name'),
    panelBadgeRace: document.getElementById('panel-badge-race'),
    panelBadgeHouse: document.getElementById('panel-badge-house'),
    panelCharDescription: document.getElementById('panel-char-description'),
    panelFamilyChips: document.getElementById('panel-family-chips'),
    panelFamilySection: document.getElementById('panel-family-section'),
    panelPromoteBtn: document.getElementById('panel-promote-btn')
  };

  // =========================================================================
  // 4. ROUTER I RUKOVANJE URL QUERY PARAMETRIMA (char, inspect)
  // =========================================================================
  function getParamsFromUrl() {
    const params = new URLSearchParams(window.location.search);
    let charId = params.get('char');
    const inspectId = params.get('inspect');

    // Podrška za stari hash ako nema query parametra (npr. #tingol)
    if (!charId && window.location.hash) {
      charId = window.location.hash.replace('#', '');
    }

    return {
      charId: charId || null,
      inspectId: inspectId || null
    };
  }

  function syncUrl(pushHistory = true) {
    const params = new URLSearchParams();

    if (state.selectedCharId) {
      params.set('char', state.selectedCharId);
    }
    if (state.inspectedEntityId) {
      params.set('inspect', state.inspectedEntityId);
    }

    const newQuery = params.toString() ? '?' + params.toString() : window.location.pathname;

    if (pushHistory) {
      // Proveri da li je URL zaista promenjen pre pushState
      const currentQuery = window.location.search || '';
      if (currentQuery !== (params.toString() ? '?' + params.toString() : '')) {
        window.history.pushState({ char: state.selectedCharId, inspect: state.inspectedEntityId }, '', newQuery);
      }
    } else {
      window.history.replaceState({ char: state.selectedCharId, inspect: state.inspectedEntityId }, '', newQuery);
    }
  }

  window.addEventListener('popstate', () => {
    const { charId, inspectId } = getParamsFromUrl();
    state.selectedCharId = charId;
    state.inspectedEntityId = inspectId;
    renderCurrentState();
  });

  // =========================================================================
  // 5. INICIJALIZACIJA I UČITAVANJE PODATAKA
  // =========================================================================
  async function init() {
    try {
      const response = await fetch('./characters.json');
      if (!response.ok) throw new Error('HTTP ' + response.status);
      state.characters = await response.json();
    } catch (e) {
      console.warn('Lokalni fetch nije uspeo, koristim ugrađenu bazu:', e);
      state.characters = EMBEDDED_CHARACTERS;
    }

    // Izgradi brzu mapu O(1)
    state.characterMap.clear();
    state.characters.forEach(char => state.characterMap.set(char.id, char));

    setupEventHandlers();
    renderQuickChips();

    // Učitaj početno stanje iz URL-a
    const { charId, inspectId } = getParamsFromUrl();
    state.selectedCharId = charId;
    state.inspectedEntityId = inspectId;
    renderCurrentState();
  }

  // =========================================================================
  // 6. RENDER LOGIKA
  // =========================================================================
  function renderCurrentState() {
    // 1. Glavna kartica
    if (state.selectedCharId && (state.characterMap.has(state.selectedCharId) || UPCOMING_ENTITIES[state.selectedCharId])) {
      renderMainCharacterCard(state.selectedCharId);
      DOM.emptyState.hidden = true;
      DOM.characterCard.hidden = false;
      DOM.backNavBtn.hidden = window.history.length <= 1;
    } else {
      DOM.characterCard.hidden = true;
      DOM.emptyState.hidden = false;
    }

    // 2. Desni panel (Drawer)
    if (state.inspectedEntityId) {
      renderSidePanel(state.inspectedEntityId);
      openSidePanelDOM();
    } else {
      closeSidePanelDOM();
    }
  }

  function renderMainCharacterCard(charId) {
    const char = state.characterMap.get(charId) || UPCOMING_ENTITIES[charId];
    if (!char) return;

    DOM.charName.textContent = char.name;
    DOM.charOriginalName.textContent = char.name_original || '';

    // Badges
    const raceClass = getRaceClassName(char.race);
    DOM.badgeRace.textContent = char.race || 'Nepoznato';
    DOM.badgeRace.className = `badge badge-race ${raceClass}`;

    if (char.house) {
      DOM.badgeHouse.textContent = char.house;
      DOM.badgeHouse.hidden = false;
    } else {
      DOM.badgeHouse.hidden = true;
    }

    if (char.gender) {
      DOM.badgeGender.textContent = char.gender;
      DOM.badgeGender.hidden = false;
    } else {
      DOM.badgeGender.hidden = true;
    }

    // Alijasi
    if (char.aliases && char.aliases.length > 0) {
      DOM.charAliases.innerHTML = char.aliases
        .map(a => `<span class="alias-tag">${escapeHTML(a)}</span>`)
        .join('');
      DOM.charAliasesSection.hidden = false;
    } else {
      DOM.charAliasesSection.hidden = true;
    }

    // Rodbina (kompaktno)
    renderCompactFamilyItem(DOM.charFather, DOM.famFatherWrap, char.father);
    renderCompactFamilyItem(DOM.charMother, DOM.famMotherWrap, char.mother);
    renderCompactFamilyItem(DOM.charSpouse, DOM.famSpouseWrap, char.spouse);
    renderCompactChildren(DOM.charChildren, DOM.famChildrenWrap, char.children);

    // Opis sa linkovanim entitetima
    DOM.charDescription.innerHTML = linkifyDescription(char.description || '', char.id);
  }

  function renderSidePanel(entityId) {
    const entity = state.characterMap.get(entityId) || UPCOMING_ENTITIES[entityId];

    if (!entity) {
      DOM.panelCharName.textContent = formatIdToTitle(entityId);
      DOM.panelCharOriginalName.textContent = '(Uskoro u indeksu)';
      DOM.panelBadgeRace.textContent = 'Lik iz Silmariliona';
      DOM.panelBadgeRace.className = 'badge badge-race';
      DOM.panelBadgeHouse.hidden = true;
      DOM.panelCharDescription.textContent = 'Ovaj lik će biti detaljno obrađen u sledećoj fazi dopune indeksa.';
      DOM.panelFamilySection.hidden = true;
      DOM.panelPromoteBtn.disabled = true;
      DOM.panelPromoteBtn.textContent = 'Uskoro dostupno';
      return;
    }

    DOM.panelCharName.textContent = entity.name;
    DOM.panelCharOriginalName.textContent = entity.name_original || '';

    // Badges
    DOM.panelBadgeRace.textContent = entity.race || 'Biće Arde';
    DOM.panelBadgeRace.className = `badge badge-race ${getRaceClassName(entity.race)}`;

    if (entity.house) {
      DOM.panelBadgeHouse.textContent = entity.house;
      DOM.panelBadgeHouse.hidden = false;
    } else {
      DOM.panelBadgeHouse.hidden = true;
    }

    // Opis (takođe podržava klik na entitete unutar panela!)
    DOM.panelCharDescription.innerHTML = linkifyDescription(entity.description || '', entity.id);

    // Povezane veze / deca / partner
    DOM.panelFamilyChips.innerHTML = '';
    const relatives = [];
    if (entity.spouse) relatives.push({ id: entity.spouse, label: 'Supružnik' });
    if (entity.father) relatives.push({ id: entity.father, label: 'Otac' });
    if (entity.mother) relatives.push({ id: entity.mother, label: 'Majka' });
    if (entity.children && entity.children.length > 0) {
      entity.children.forEach(c => relatives.push({ id: c, label: 'Dete' }));
    }

    if (relatives.length > 0) {
      DOM.panelFamilySection.hidden = false;
      relatives.forEach(rel => {
        const target = state.characterMap.get(rel.id) || UPCOMING_ENTITIES[rel.id];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'panel-chip';
        btn.textContent = `${rel.label}: ${target ? target.name : formatIdToTitle(rel.id)}`;
        btn.addEventListener('click', () => {
          // Klik na vezu unutar panela otvara taj entitet u panelu
          state.inspectedEntityId = rel.id;
          syncUrl(true);
          renderSidePanel(rel.id);
        });
        DOM.panelFamilyChips.appendChild(btn);
      });
    } else {
      DOM.panelFamilySection.hidden = true;
    }

    // Dugme za otvaranje kao glavni profil
    DOM.panelPromoteBtn.disabled = false;
    DOM.panelPromoteBtn.innerHTML = `Otvori kao glavni profil &rarr;`;
    DOM.panelPromoteBtn.onclick = () => {
      // Glavna navigacija: novi glavni lik, panel se zatvara
      state.selectedCharId = entity.id;
      state.inspectedEntityId = null;
      syncUrl(true);
      renderCurrentState();
    };
  }

  function openSidePanelDOM() {
    DOM.sidePanel.hidden = false;
    DOM.sidePanelBackdrop.hidden = false;
    // Mala pauza za CSS tranziciju
    requestAnimationFrame(() => {
      DOM.sidePanel.classList.add('open');
      DOM.sidePanelBackdrop.classList.add('open');
    });
  }

  function closeSidePanelDOM() {
    DOM.sidePanel.classList.remove('open');
    DOM.sidePanelBackdrop.classList.remove('open');
    setTimeout(() => {
      if (!DOM.sidePanel.classList.contains('open')) {
        DOM.sidePanel.hidden = true;
        DOM.sidePanelBackdrop.hidden = true;
      }
    }, 280);
  }

  // =========================================================================
  // 7. AUTOMATSKO LINKOVANJE ENTITETA U TEKSTU OPISA
  // =========================================================================
  function linkifyDescription(text, currentId) {
    if (!text) return '';

    let linkedText = text;

    // Prođi kroz sve definisane šablone entiteta
    ENTITY_PATTERNS.forEach(({ pattern, id }) => {
      // Nemoj linkovati samog sebe
      if (id === currentId) return;

      linkedText = linkedText.replace(pattern, (match) => {
        return `<button type="button" class="desc-entity-link" data-entity-id="${id}" title="Brzi uvid u desnom panelu">${match}</button>`;
      });
    });

    return linkedText;
  }

  // Pomoćni renderer za rodbinske elemente
  function renderCompactFamilyItem(valueEl, wrapEl, relativeId) {
    if (!relativeId) {
      wrapEl.hidden = true;
      valueEl.innerHTML = '-';
      return;
    }

    wrapEl.hidden = false;
    const rel = state.characterMap.get(relativeId) || UPCOMING_ENTITIES[relativeId];

    if (rel) {
      valueEl.innerHTML = `<button type="button" class="node-link" data-entity-id="${rel.id || relativeId}">${escapeHTML(rel.name)}</button>`;
    } else {
      valueEl.innerHTML = `<span class="node-link-unloaded">${escapeHTML(formatIdToTitle(relativeId))}</span>`;
    }
  }

  function renderCompactChildren(valueEl, wrapEl, childrenIds) {
    if (!childrenIds || childrenIds.length === 0) {
      wrapEl.hidden = true;
      valueEl.innerHTML = '-';
      return;
    }

    wrapEl.hidden = false;
    valueEl.innerHTML = childrenIds.map(childId => {
      const child = state.characterMap.get(childId) || UPCOMING_ENTITIES[childId];
      if (child) {
        return `<button type="button" class="node-link" data-entity-id="${child.id || childId}">${escapeHTML(child.name)}</button>`;
      }
      return `<span class="node-link-unloaded">${escapeHTML(formatIdToTitle(childId))}</span>`;
    }).join(', ');
  }

  function renderQuickChips() {
    const list = ['manwe', 'ulmo', 'tingol', 'melijana', 'mairon_sauron', 'finve', 'tulkas'];
    DOM.quickChips.innerHTML = '';

    list.forEach(id => {
      const char = state.characterMap.get(id);
      if (char) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chip-btn';
        btn.textContent = char.name;
        btn.addEventListener('click', () => {
          selectMainCharacter(char.id);
        });
        DOM.quickChips.appendChild(btn);
      }
    });
  }

  // =========================================================================
  // 8. EVENT HANDLERI & INTERAKCIJA
  // =========================================================================
  function setupEventHandlers() {
    // Delegirani klik na entitete u opisu i rodbini
    document.addEventListener('click', (e) => {
      // 1. Klik na interaktivni entitet u tekstu opisa
      const descEntity = e.target.closest('.desc-entity-link');
      if (descEntity) {
        e.preventDefault();
        const entityId = descEntity.dataset.entityId;
        openInspector(entityId);
        return;
      }

      // 2. Klik na rodbinski link u glavnoj kartici
      const nodeLink = e.target.closest('.node-link');
      if (nodeLink) {
        e.preventDefault();
        const entityId = nodeLink.dataset.entityId;
        // Klik na rodbinski link u kartici otvara brzi uvid sa strane
        openInspector(entityId);
        return;
      }

      // 3. Klik van padajuće pretrage
      if (!e.target.closest('.search-section')) {
        DOM.searchResults.hidden = true;
      }
    });

    // Zatvaranje desnog panela
    DOM.sidePanelCloseBtn.addEventListener('click', closeInspector);
    DOM.sidePanelBackdrop.addEventListener('click', closeInspector);

    // Prečica na tastaturi: Escape zatvara panel ili pretragu
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!DOM.sidePanel.hidden) {
          closeInspector();
        } else if (!DOM.searchResults.hidden) {
          DOM.searchResults.hidden = true;
        }
      }
    });

    // Zatvaranje glavne kartice
    DOM.closeCardBtn.addEventListener('click', () => {
      state.selectedCharId = null;
      state.inspectedEntityId = null;
      syncUrl(true);
      renderCurrentState();
    });

    // Back dugme
    DOM.backNavBtn.addEventListener('click', () => {
      window.history.back();
    });

    // Pretraga unos
    DOM.searchInput.addEventListener('input', handleSearchInput);
    DOM.clearSearchBtn.addEventListener('click', () => {
      DOM.searchInput.value = '';
      DOM.clearSearchBtn.hidden = true;
      DOM.searchResults.hidden = true;
      DOM.searchInput.focus();
    });

    // Filter pills
    DOM.filterPills.addEventListener('click', (e) => {
      const pill = e.target.closest('.pill');
      if (!pill) return;

      DOM.filterPills.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      state.currentFilter = pill.dataset.filter;

      if (DOM.searchInput.value.trim().length > 0) {
        executeSearch(DOM.searchInput.value.trim());
      }
    });
  }

  // Akcije promene stanja
  function selectMainCharacter(charId) {
    state.selectedCharId = charId;
    state.inspectedEntityId = null; // Zatvori desni panel pri novom glavnom izboru
    syncUrl(true);
    renderCurrentState();
  }

  function openInspector(entityId) {
    state.inspectedEntityId = entityId;
    syncUrl(true);
    renderCurrentState();
  }

  function closeInspector() {
    state.inspectedEntityId = null;
    syncUrl(true);
    closeSidePanelDOM();
  }

  // Pretraga implementacija
  function handleSearchInput(e) {
    const q = e.target.value.trim();
    DOM.clearSearchBtn.hidden = q.length === 0;

    if (q.length === 0) {
      DOM.searchResults.hidden = true;
      return;
    }

    executeSearch(q);
  }

  function executeSearch(query) {
    const normQ = normalizeText(query);

    const matches = state.characters.filter(char => {
      if (state.currentFilter !== 'all') {
        if (!char.race.toLowerCase().includes(state.currentFilter.toLowerCase())) {
          return false;
        }
      }

      if (normalizeText(char.name).includes(normQ)) return true;
      if (normalizeText(char.name_original).includes(normQ)) return true;
      if (char.aliases && char.aliases.some(a => normalizeText(a).includes(normQ))) return true;

      return false;
    });

    renderSearchResults(matches.slice(0, 8));
  }

  function renderSearchResults(results) {
    DOM.searchResults.innerHTML = '';

    if (results.length === 0) {
      DOM.searchResults.innerHTML = '<div class="no-results-msg">Nema pronađenih likova.</div>';
      DOM.searchResults.hidden = false;
      return;
    }

    results.forEach(char => {
      const item = document.createElement('div');
      item.className = 'search-result-item';
      item.innerHTML = `
        <div class="result-main">
          <span class="result-name">${escapeHTML(char.name)}</span>
          <span class="result-sub">${escapeHTML(char.name_original || '')}</span>
        </div>
        <span class="result-badge">${escapeHTML(char.race)}</span>
      `;
      item.addEventListener('click', () => {
        DOM.searchResults.hidden = true;
        DOM.searchInput.value = '';
        DOM.clearSearchBtn.hidden = true;
        selectMainCharacter(char.id);
      });
      DOM.searchResults.appendChild(item);
    });

    DOM.searchResults.hidden = false;
  }

  // =========================================================================
  // 9. POMOĆNE FUNKCIJE
  // =========================================================================
  function normalizeText(str) {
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

  function escapeHTML(str) {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getRaceClassName(race) {
    if (!race) return '';
    const r = race.toLowerCase();
    if (r.includes('pali')) return 'pali';
    if (r.includes('vala')) return 'vala';
    if (r.includes('maja')) return 'maja';
    if (r.includes('vilovnjak')) return 'vilovnjak';
    return '';
  }

  function formatIdToTitle(id) {
    if (!id) return '';
    if (UPCOMING_ENTITIES[id]) return UPCOMING_ENTITIES[id].name;
    return id.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  }

  // Pokreni aplikaciju
  document.addEventListener('DOMContentLoaded', init);
})();
