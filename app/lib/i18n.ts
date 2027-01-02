// Minimal two-language support. Spanish exists only for Medellín:
// routes live under /es/<city>/... and only that city has them.
export type Lang = 'en' | 'es';

export const SPANISH_CITY_SLUG = 'medellin-colombia';

export function cityHasSpanish(city: { slug: string }): boolean {
  return city.slug === SPANISH_CITY_SLUG;
}

/** Prefix a path with /es when it belongs to the Spanish city and lang is es. */
export function localizeHref(href: string, lang: Lang): string {
  if (lang !== 'es' || !href.startsWith('/')) return href;
  if (href === `/${SPANISH_CITY_SLUG}` || href.startsWith(`/${SPANISH_CITY_SLUG}/`)) {
    return `/es${href}`;
  }
  return href;
}

/** Strip the /es prefix (used by the language toggle on Spanish pages). */
export function delocalizeHref(href: string): string {
  if (href === '/es') return '/';
  if (href.startsWith('/es/')) return href.slice(3);
  return href;
}

export function eventsBasePath(citySlug: string, lang: Lang): string {
  return lang === 'es' ? `/es/${citySlug}/events` : `/${citySlug}/events`;
}

const DAY_NAMES_LONG: Record<Lang, string[]> = {
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  es: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'],
};

const DAY_NAMES_SHORT: Record<Lang, string[]> = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  es: ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'],
};

const MONTH_NAMES_SHORT: Record<Lang, string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
};

export function dayNamesLong(lang: Lang): string[] {
  return DAY_NAMES_LONG[lang];
}

export function dayNamesShort(lang: Lang): string[] {
  return DAY_NAMES_SHORT[lang];
}

export function monthNamesShort(lang: Lang): string[] {
  return MONTH_NAMES_SHORT[lang];
}

export interface UiStrings {
  navEvents: string;
  navAbout: string;
  navContact: string;
  navHome: string;
  openMenu: string;
  closeMenu: string;
  navMenuLabel: string;
  navigation: string;
  preferences: string;
  primaryLabel: string;
  otherLangLabel: string;
  footerSupport: string;
  footerBuyDrink: string;
  footerCitiesLabel: string;
  footerContactLabel: string;
  heroEventSingular: string;
  heroEventsPlural: string;
  heroLastUpdated: string;
  heroFallbackTitle: (cityName: string) => string;
  heroFallbackLead: (cityName: string) => string;
  chipsPopular: string;
  chipsAllCityEvents: (cityName: string) => string;
  chipsLabel: (cityName: string) => string;
  today: string;
  tomorrow: string;
  allEvents: string;
  all: string;
  mobileAllLine2: string;
  eventWordSingular: string;
  eventWordPlural: string;
  dayListLabel: string;
  pickDayLabel: string;
  searchPlaceholder: string;
  searchLabel: string;
  clearSearch: string;
  filters: string;
  filtersAndSearch: string;
  hide: string;
  edit: string;
  show: string;
  resetFilters: string;
  reset: string;
  resetAll: string;
  resetAllCount: (count: number) => string;
  filterAll: string;
  selectAll: string;
  clear: string;
  noOptions: string;
  selectedCount: (count: number) => string;
  priceCategory: string;
  freeOrDonation: string;
  freeWord: string;
  priceQuickFilters: string;
  maxPriceLabel: string;
  allFreeNote: string;
  categoryAge: string;
  categoryActivity: string;
  categoryTime: string;
  categoryArea: string;
  eventTypeLabel: string;
  eventTypeAll: string;
  eventTypeRecurring: string;
  eventTypeOneTime: string;
  navLiked: string;
  likeLabel: string;
  likedLabel: string;
  likeEvent: (title: string) => string;
  unlikeEvent: (title: string) => string;
  likedHeading: string;
  likedSubheading: string;
  likedEmptyTitle: string;
  likedEmptyText: string;
  likedEmptyDay: string;
  likedStorageNote: string;
  selectAges: string;
  ages: string;
  selectActivities: string;
  activities: string;
  timeOfDay: string;
  selectAreas: string;
  areas: string;
  allEventsHeading: string;
  allEventsSubheading: (cityName: string) => string;
  nothingListed: string;
  nothingWithFilters: string;
  tryClearing: string;
  knowEvent: (cityName: string) => string;
  submitEvent: string;
  timeVaries: string;
  timeTo: string;
  nextUp: string;
  hostedBy: string;
  moreDetails: string;
  expandDetails: (title: string) => string;
  collapseDetails: (title: string) => string;
  openInMaps: string;
  map: string;
  eventPage: string;
  suggestEdit: string;
  addToCalendar: string;
  noUpcomingDate: string;
  addEventToCalendar: string;
  copyEventSummary: string;
  proveIt: string;
  noSourceYet: string;
  proveItDialog: string;
  wantMoreProof: string;
  share: string;
  copied: string;
  copyInviteTitle: string;
  copiedInviteTitle: string;
  shareAria: (title: string) => string;
  copiedAria: (title: string) => string;
  inviteCopiedSr: string;
  copiedToClipboard: string;
  closeLabel: (label: string) => string;
  backToAllEvents: (cityName: string) => string;
  exploreAllEvents: (cityName: string) => string;
  breadcrumbHome: string;
  breadcrumbCityEvents: (cityName: string) => string;
}

export const UI: Record<Lang, UiStrings> = {
  en: {
    navEvents: 'Events',
    navAbout: 'About',
    navContact: 'Contact',
    navHome: 'Home',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    navMenuLabel: 'Navigation menu',
    navigation: 'Navigation',
    preferences: 'Preferences',
    primaryLabel: 'Primary',
    otherLangLabel: 'Español',
    footerSupport: 'Free for all, no ads.',
    footerBuyDrink: 'Buy me a drink.',
    footerCitiesLabel: 'Cities',
    footerContactLabel: 'Contact us',
    heroEventSingular: 'Event & Activity',
    heroEventsPlural: 'Events & Activities',
    heroLastUpdated: 'Last updated:',
    heroFallbackTitle: (cityName) => `${cityName} Community Listings`,
    heroFallbackLead: (cityName) =>
      `Regular community events, weekly activities, and recurring meetups all in one place. Find things to do including weekly meetups, classes, and fun stuff to do in ${cityName}.`,
    chipsPopular: 'Popular',
    chipsAllCityEvents: (cityName) => `All ${cityName} Events`,
    chipsLabel: (cityName) => `Popular ${cityName} categories`,
    today: 'Today',
    tomorrow: 'Tomorrow',
    allEvents: 'All Events',
    all: 'All',
    mobileAllLine2: 'Events',
    eventWordSingular: 'event',
    eventWordPlural: 'events',
    dayListLabel: 'Day list',
    pickDayLabel: 'Pick day',
    searchPlaceholder: 'Search events, places, tags...',
    searchLabel: 'Search events',
    clearSearch: 'Clear search query',
    filters: 'Filters',
    filtersAndSearch: 'Filters & Search',
    hide: 'Hide',
    edit: 'Edit',
    show: 'Show',
    resetFilters: 'Reset filters',
    reset: 'Reset',
    resetAll: 'Reset all',
    resetAllCount: (count) => `Reset all ${count} filters`,
    filterAll: 'All',
    selectAll: 'Select all',
    clear: 'Clear',
    noOptions: 'No options available',
    selectedCount: (count) => `${count} selected`,
    priceCategory: 'Price',
    freeOrDonation: 'Free / donation',
    freeWord: 'Free',
    priceQuickFilters: 'Price quick filters',
    maxPriceLabel: 'Maximum price',
    allFreeNote: 'All listed events are free or by donation.',
    categoryAge: 'Age',
    categoryActivity: 'Activity',
    categoryTime: 'Time',
    categoryArea: 'Area',
    eventTypeLabel: 'Event type',
    eventTypeAll: 'All',
    eventTypeRecurring: 'Recurring',
    eventTypeOneTime: 'One-time',
    navLiked: 'Liked',
    likeLabel: 'Like',
    likedLabel: 'Liked',
    likeEvent: (title) => `Like ${title}`,
    unlikeEvent: (title) => `Remove ${title} from liked events`,
    likedHeading: 'Liked events',
    likedSubheading: 'Only events you liked, from every city.',
    likedEmptyTitle: 'No liked events yet',
    likedEmptyText: 'Tap the heart on any event and it will show up here.',
    likedEmptyDay: 'No liked events this day.',
    likedStorageNote: 'Saved on this device only. Clearing your browser history or site data removes them.',
    selectAges: 'Select ages',
    ages: 'Ages',
    selectActivities: 'Select activities',
    activities: 'Activities',
    timeOfDay: 'Time of day',
    selectAreas: 'Select areas',
    areas: 'Areas',
    allEventsHeading: 'All Events',
    allEventsSubheading: (cityName) => `All ${cityName} events & activities`,
    nothingListed: 'Nothing listed',
    nothingWithFilters: ' with these filters',
    tryClearing: 'Try clearing your filters to see more events.',
    knowEvent: (cityName) => `Know an event or group happening in ${cityName}?`,
    submitEvent: 'Submit an event',
    timeVaries: 'Time varies',
    timeTo: 'to',
    nextUp: 'Next up',
    hostedBy: 'Hosted by',
    moreDetails: 'More details',
    expandDetails: (title) => `Expand details for ${title}`,
    collapseDetails: (title) => `Collapse details for ${title}`,
    openInMaps: 'Open location in maps',
    map: 'Map',
    eventPage: 'Event page',
    suggestEdit: 'Suggest edit',
    addToCalendar: 'Add to Calendar',
    noUpcomingDate: 'No upcoming date available',
    addEventToCalendar: 'Add event to calendar',
    copyEventSummary: 'Copy event summary',
    proveIt: 'Prove It',
    noSourceYet: 'No source details listed yet',
    proveItDialog: 'Event source and verification details',
    wantMoreProof: 'Want more proof? Contact ',
    share: 'Share',
    copied: 'Copied!',
    copyInviteTitle: 'Copy invite and link',
    copiedInviteTitle: 'Copied invite and link',
    shareAria: (title) => `Share ${title}`,
    copiedAria: (title) => `Copied invite and link for ${title}`,
    inviteCopiedSr: 'Event invite and link copied to clipboard.',
    copiedToClipboard: 'Copied to clipboard',
    closeLabel: (label) => `Close ${label}`,
    backToAllEvents: (cityName) => `All ${cityName} events`,
    exploreAllEvents: (cityName) => `Explore all ${cityName} events →`,
    breadcrumbHome: 'Home',
    breadcrumbCityEvents: (cityName) => `${cityName} Events`,
  },
  es: {
    navEvents: 'Eventos',
    navAbout: 'Acerca de',
    navContact: 'Contacto',
    navHome: 'Inicio',
    openMenu: 'Abrir menú',
    closeMenu: 'Cerrar menú',
    navMenuLabel: 'Menú de navegación',
    navigation: 'Navegación',
    preferences: 'Preferencias',
    primaryLabel: 'Principal',
    otherLangLabel: 'English',
    footerSupport: 'Gratis para todos, sin anuncios.',
    footerBuyDrink: 'Invítame a un trago.',
    footerCitiesLabel: 'Ciudades',
    footerContactLabel: 'Contáctanos',
    heroEventSingular: 'Evento y actividad',
    heroEventsPlural: 'Eventos y actividades',
    heroLastUpdated: 'Última actualización:',
    heroFallbackTitle: (cityName) => `Eventos comunitarios en ${cityName}`,
    heroFallbackLead: (cityName) =>
      `Eventos comunitarios regulares, actividades semanales y encuentros recurrentes en un solo lugar. Encuentra qué hacer en ${cityName}: encuentros semanales, clases y planes para salir.`,
    chipsPopular: 'Popular',
    chipsAllCityEvents: (cityName) => `Todos los eventos de ${cityName}`,
    chipsLabel: (cityName) => `Categorías populares de ${cityName}`,
    today: 'Hoy',
    tomorrow: 'Mañana',
    allEvents: 'Todos los eventos',
    all: 'Todos',
    mobileAllLine2: 'Eventos',
    eventWordSingular: 'evento',
    eventWordPlural: 'eventos',
    dayListLabel: 'Lista de días',
    pickDayLabel: 'Elegir día',
    searchPlaceholder: 'Buscar eventos, lugares, etiquetas...',
    searchLabel: 'Buscar eventos',
    clearSearch: 'Borrar búsqueda',
    filters: 'Filtros',
    filtersAndSearch: 'Filtros y búsqueda',
    hide: 'Ocultar',
    edit: 'Editar',
    show: 'Mostrar',
    resetFilters: 'Restablecer filtros',
    reset: 'Restablecer',
    resetAll: 'Restablecer todo',
    resetAllCount: (count) => `Restablecer los ${count} filtros`,
    filterAll: 'Todos',
    selectAll: 'Seleccionar todo',
    clear: 'Borrar',
    noOptions: 'Sin opciones disponibles',
    selectedCount: (count) => `${count} seleccionados`,
    priceCategory: 'Precio',
    freeOrDonation: 'Gratis / donación',
    freeWord: 'Gratis',
    priceQuickFilters: 'Filtros rápidos de precio',
    maxPriceLabel: 'Precio máximo',
    allFreeNote: 'Todos los eventos listados son gratis o con donación.',
    categoryAge: 'Edad',
    categoryActivity: 'Actividad',
    categoryTime: 'Hora',
    categoryArea: 'Zona',
    eventTypeLabel: 'Tipo de evento',
    eventTypeAll: 'Todos',
    eventTypeRecurring: 'Recurrentes',
    eventTypeOneTime: 'Únicos',
    navLiked: 'Favoritos',
    likeLabel: 'Me gusta',
    likedLabel: 'Favorito',
    likeEvent: (title) => `Marcar ${title} como favorito`,
    unlikeEvent: (title) => `Quitar ${title} de favoritos`,
    likedHeading: 'Eventos favoritos',
    likedSubheading: 'Solo los eventos que marcaste, de todas las ciudades.',
    likedEmptyTitle: 'Aún no tienes favoritos',
    likedEmptyText: 'Toca el corazón en cualquier evento y aparecerá aquí.',
    likedEmptyDay: 'No tienes eventos favoritos este día.',
    likedStorageNote: 'Guardado solo en este dispositivo. Si borras el historial o los datos del sitio, se eliminan.',
    selectAges: 'Seleccionar edades',
    ages: 'Edades',
    selectActivities: 'Seleccionar actividades',
    activities: 'Actividades',
    timeOfDay: 'Hora del día',
    selectAreas: 'Seleccionar zonas',
    areas: 'Zonas',
    allEventsHeading: 'Todos los eventos',
    allEventsSubheading: (cityName) =>
      `Todos los eventos y actividades de ${cityName}`,
    nothingListed: 'Nada por aquí',
    nothingWithFilters: ' con estos filtros',
    tryClearing: 'Prueba quitar los filtros para ver más eventos.',
    knowEvent: (cityName) => `¿Conoces un evento o grupo en ${cityName}?`,
    submitEvent: 'Enviar un evento',
    timeVaries: 'Horario variable',
    timeTo: 'a',
    nextUp: 'A continuación',
    hostedBy: 'Organizado por',
    moreDetails: 'Más detalles',
    expandDetails: (title) => `Ver detalles de ${title}`,
    collapseDetails: (title) => `Ocultar detalles de ${title}`,
    openInMaps: 'Abrir ubicación en mapas',
    map: 'Mapa',
    eventPage: 'Página del evento',
    suggestEdit: 'Sugerir un cambio',
    addToCalendar: 'Añadir al calendario',
    noUpcomingDate: 'Sin fecha próxima disponible',
    addEventToCalendar: 'Añadir evento al calendario',
    copyEventSummary: 'Copiar resumen del evento',
    proveIt: 'Verifícalo',
    noSourceYet: 'Aún no hay fuentes listadas',
    proveItDialog: 'Fuente del evento y detalles de verificación',
    wantMoreProof: '¿Quieres más pruebas? Contacta a ',
    share: 'Compartir',
    copied: '¡Copiado!',
    copyInviteTitle: 'Copiar invitación y enlace',
    copiedInviteTitle: 'Invitación y enlace copiados',
    shareAria: (title) => `Compartir ${title}`,
    copiedAria: (title) => `Invitación y enlace copiados para ${title}`,
    inviteCopiedSr: 'Invitación y enlace del evento copiados.',
    copiedToClipboard: 'Copiado',
    closeLabel: (label) => `Cerrar ${label}`,
    backToAllEvents: (cityName) => `Todos los eventos de ${cityName}`,
    exploreAllEvents: (cityName) => `Explora todos los eventos de ${cityName} →`,
    breadcrumbHome: 'Inicio',
    breadcrumbCityEvents: (cityName) => `Eventos en ${cityName}`,
  },
};

export function ui(lang: Lang): UiStrings {
  return UI[lang];
}

// ---- Display translations for sheet-data values (values stay English in
// the data and in filter matching; only the label shown changes). ----

const ACTIVITY_ES: Record<string, string> = {
  Art: 'Arte',
  Business: 'Negocios',
  Comedy: 'Comedia',
  Crafts: 'Manualidades',
  Dance: 'Baile',
  Film: 'Cine',
  Fitness: 'Ejercicio',
  Games: 'Juegos',
  Karaoke: 'Karaoke',
  Language: 'Idiomas',
  Music: 'Música',
  'Open Mic': 'Micrófono abierto',
  Party: 'Fiesta',
  Reading: 'Lectura',
  Science: 'Ciencia',
  Sports: 'Deportes',
  Technology: 'Tecnología',
  Trivia: 'Trivia',
  Wellness: 'Bienestar',
};

const AGE_ES: Record<string, string> = {
  Adults: 'Adultos',
  Youth: 'Jóvenes',
  'All ages': 'Todas las edades',
  'All Ages': 'Todas las edades',
};

const TIME_GROUP_ES: Record<string, string> = {
  Morning: 'Mañana',
  Afternoon: 'Tarde',
  Evening: 'Atardecer',
  Night: 'Noche',
};

const TIME_RANGE_ES: Record<string, string> = {
  Morning: 'antes de las 12 p. m.',
  Afternoon: '12 p. m. - 5 p. m.',
  Evening: '5 p. m. - 8 p. m.',
  Night: '8 p. m.+',
};

export function translateActivity(value: string, lang: Lang): string {
  if (lang !== 'es') return value;
  return ACTIVITY_ES[value] ?? value;
}

export function translateAge(value: string, lang: Lang): string {
  if (lang !== 'es') return value;
  return AGE_ES[value] ?? value;
}

export function translateTimeGroup(value: string, lang: Lang): string {
  if (lang !== 'es') return value;
  return TIME_GROUP_ES[value] ?? value;
}

export function translateTimeRange(groupName: string, fallback: string, lang: Lang): string {
  if (lang !== 'es') return fallback;
  return TIME_RANGE_ES[groupName] ?? fallback;
}

/** "Free" / "Free (donation)" style price cells shown on Spanish pages. */
export function translatePriceLabel(price: string, lang: Lang): string {
  if (lang !== 'es' || !price) return price;
  if (/^price not confirmed$/i.test(price.trim())) return 'Precio no confirmado';
  return price.replace(/^free\b/i, 'Gratis');
}

const DAY_TOKEN_ES: Record<string, string> = {
  mon: 'lun',
  monday: 'lunes',
  tue: 'mar',
  tues: 'mar',
  tuesday: 'martes',
  wed: 'mié',
  wednesday: 'miércoles',
  thu: 'jue',
  thur: 'jue',
  thurs: 'jue',
  thursday: 'jueves',
  fri: 'vie',
  friday: 'viernes',
  sat: 'sáb',
  saturday: 'sábado',
  sun: 'dom',
  sunday: 'domingo',
};

const ORDINAL_ES: Record<string, string> = {
  '1st': '1er',
  '2nd': '2do',
  '3rd': '3er',
  '4th': '4to',
  '5th': '5to',
  last: 'último',
};

/**
 * Translate the site's controlled recurrence vocabulary (the Frequency
 * column values and week-of-month notes like "Monthly, 1st & 3rd Tue").
 * Anything unrecognized passes through unchanged.
 */
export function translateRecurrenceText(text: string, lang: Lang): string {
  if (lang !== 'es' || !text) return text;
  let out = text;
  out = out.replace(/\bWeekly\b/i, 'Cada semana');
  out = out.replace(/\bBi-weekly\b/i, 'Cada dos semanas');
  out = out.replace(/\bBi-monthly\b/i, 'Cada dos meses');
  out = out.replace(/\bMonthly\b/i, 'Cada mes');
  out = out.replace(/\b(1st|2nd|3rd|4th|5th|last)\b/gi, (m) => ORDINAL_ES[m.toLowerCase()] ?? m);
  out = out.replace(/&/g, 'y');
  out = out.replace(
    /\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Mon|Tues|Tue|Wed|Thurs|Thur|Thu|Fri|Sat|Sun)\b/g,
    (m) => DAY_TOKEN_ES[m.toLowerCase()] ?? m
  );
  out = out.replace(/Irregular — Next:/i, 'Irregular — Próximo:');
  out = out.replace(/\bVaries\b/i, 'Varía');
  return out;
}

/** All-events directory group headers: "Daily", "Monday", "Other Schedules". */
export function translateGroupLabel(label: string, lang: Lang): string {
  if (lang !== 'es') return label;
  if (/^daily$/i.test(label)) return 'Todos los días';
  if (/^other schedules$/i.test(label)) return 'Otros horarios';
  const translated = translateDayCell(label, lang);
  return translated.charAt(0).toUpperCase() + translated.slice(1);
}

/** Translate weekday tokens in a Day of Week cell ("Wed", "Mon, Wed"). */
export function translateDayCell(text: string, lang: Lang): string {
  if (lang !== 'es' || !text) return text;
  if (/^varies$/i.test(text.trim())) return 'Varía';
  return text.replace(
    /\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Mon|Tues|Tue|Wed|Thurs|Thur|Thu|Fri|Sat|Sun)\b/g,
    (m) => DAY_TOKEN_ES[m.toLowerCase()] ?? m
  );
}

const PRE_REG_ES: [RegExp, string][] = [
  [/^drop-in \(sign-up (.+)\)$/i, 'Sin inscripción (registro $1)'],
  [/^drop-in$/i, 'Sin inscripción'],
  [/^registration required\.?$/i, 'Inscripción obligatoria.'],
  [/^registration recommended\.?$/i, 'Se recomienda inscribirse.'],
  [/^registration$/i, 'Inscripción'],
];

export function translatePreRegistration(text: string, lang: Lang): string {
  if (lang !== 'es' || !text) return text;
  for (const [pattern, replacement] of PRE_REG_ES) {
    if (pattern.test(text.trim())) return text.trim().replace(pattern, replacement);
  }
  return text;
}
