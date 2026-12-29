// Wikipedia page titles only. Coordinates and photos come from Wikipedia at runtime.
export const DESTINATIONS = {
  'Delhi NCR': {
    cities: ['delhi', 'new delhi', 'noida', 'greater noida', 'gurugram', 'gurgaon', 'faridabad', 'ghaziabad'],
    places: {
      Delhi: ['India Gate', 'Akshardham (Delhi)', 'Red Fort', 'Qutb Minar', 'Lotus Temple', "Humayun's Tomb", 'Connaught Place, New Delhi', 'Jama Masjid, Delhi', 'Chandni Chowk', 'Gurudwara Bangla Sahib', 'National Zoological Park Delhi', 'Lodhi Gardens', 'Jantar Mantar, New Delhi'],
      Noida: ['Okhla Sanctuary', 'Rashtriya Dalit Prerna Sthal and Green Garden', 'ISKCON Temple Noida'],
      'Greater Noida': ['Buddh International Circuit', 'Surajpur Wetland'],
      Gurugram: ['Sultanpur National Park', 'Damdama Lake', 'Sheetla Mata Mandir Gurgaon'],
      Faridabad: ['Surajkund', 'Raja Nahar Singh Palace'],
      Ghaziabad: ['ISKCON Temple Ghaziabad', 'Swarna Jayanti Park'],
    },
  },
  Jaipur: { cities: ['jaipur'], places: { Jaipur: ['Hawa Mahal', 'Amber Fort', 'City Palace, Jaipur', 'Jantar Mantar, Jaipur', 'Jal Mahal', 'Nahargarh Fort'] } },
  Mumbai: { cities: ['mumbai', 'navi mumbai'], places: { Mumbai: ['Gateway of India', 'Marine Drive, Mumbai', 'Elephanta Caves', 'Juhu', 'Siddhivinayak Temple, Mumbai', 'Sanjay Gandhi National Park'] } },
  Bengaluru: { cities: ['bengaluru', 'bangalore'], places: { Bengaluru: ['Lalbagh', 'Cubbon Park', 'Bangalore Palace', "Tipu Sultan's Summer Palace", 'Bannerghatta National Park'] } },
  Goa: { cities: ['goa', 'panaji', 'panjim', 'margao', 'calangute', 'candolim', 'anjuna'], places: { Goa: ['Basilica of Bom Jesus', 'Fort Aguada', 'Calangute', 'Dudhsagar Falls', 'Chapora Fort'] } },
};

export function destinationFor(city = '') {
  const key = city.trim().toLowerCase();
  const match = Object.entries(DESTINATIONS).find(([, value]) => value.cities.includes(key));
  return match ? { name: match[0], places: match[1].places } : null;
}

export async function fetchDestinations(places, signal) {
  const wanted = Object.entries(places).flatMap(([region, titles]) => titles.map((title) => ({ region, title })));
  const params = new URLSearchParams({
    action: 'query', format: 'json', origin: '*', redirects: '1',
    prop: 'coordinates|pageimages', colimit: 'max', pilimit: 'max', pithumbsize: '480',
    titles: wanted.map((item) => item.title).join('|'),
  });
  const response = await fetch(`https://en.wikipedia.org/w/api.php?${params}`, { signal });
  if (!response.ok) throw new Error('Destinations unavailable');
  const { query = {} } = await response.json();
  const renamed = Object.fromEntries([...(query.normalized || []), ...(query.redirects || [])].map((item) => [item.from, item.to]));
  const pages = Object.values(query.pages || {});
  const seen = new Set();
  return wanted.flatMap(({ region, title }) => {
    let name = title;
    for (let step = 0; step < 3 && renamed[name]; step += 1) name = renamed[name];
    const page = pages.find((item) => item.title === name);
    const point = page?.coordinates?.[0];
    if (!point || seen.has(page.pageid)) return [];
    seen.add(page.pageid);
    return [{ id: page.pageid, name: title, region, latitude: point.lat, longitude: point.lon, image: page.thumbnail?.source || '', source: `https://en.wikipedia.org/?curid=${page.pageid}` }];
  });
}