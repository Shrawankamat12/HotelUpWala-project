import { customerImageUrl } from './media.js';
import amargosaHotel from '../../assets/customer/hotel-amargosa.jpg';
import laosBungalows from '../../assets/customer/hotel-bungalows-laos.jpg';
import singaporeHotel from '../../assets/customer/singapore-hotel-cityscape.jpg';
import comfortInnLobby from '../../assets/customer/hotel-lobby-comfort-inn.jpg';
import decoHotelLobby from '../../assets/customer/hotel-lobby-deco-canberra.jpg';

export const EDITORIAL_PHOTOS = [
  {
    src: amargosaHotel,
    title: 'Amargosa Opera House and Hotel',
    artist: 'Tuxyso',
    source: 'https://commons.wikimedia.org/wiki/File:Amargosa_Opera_House_01_2013.jpg',
    license: 'CC BY-SA 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
  },
  {
    src: laosBungalows,
    title: 'Floating bungalows in Don Khon, Laos',
    artist: 'Basile Morin',
    source: 'https://commons.wikimedia.org/wiki/File:Colorful_floating_bungalows_in_Don_Khon,_Laos.jpg',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  },
  {
    src: singaporeHotel,
    title: 'Marina Bay Sands Hotel in Singapore',
    artist: 'Basile Morin',
    source: 'https://commons.wikimedia.org/wiki/File:Cricket_match_and_Marina_Bay_Sands_Hotel_in_Singapore.jpg',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  },
  {
    src: comfortInnLobby,
    title: 'Comfort Inn & Suites hotel lobby in Huntingdon, Pennsylvania',
    artist: 'Harrison Keely',
    source: 'https://commons.wikimedia.org/wiki/File:A_Comfort_Inn_%26_Suites_hotel_chain_property_in_Huntingdon,_Pennsylvania_08.jpg',
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  {
    src: decoHotelLobby,
    title: 'Deco Hotel lobby in Canberra',
    artist: 'Explorer8GgN$!&',
    source: 'https://commons.wikimedia.org/wiki/File:Deco_Hotel_in_Canberra.jpg',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  },
];

export const ABOUT_EDITORIAL_PHOTO = EDITORIAL_PHOTOS[3];

export const DEFAULT_HERO_INTERVAL = 4500;

export function getHeroSlides(home) {
  const managedSlides = (home?.banners || [])
    .filter((banner) => banner.active === true && banner.placement === 'hero')
    .map((banner) => ({
      id: banner.id || banner._id || banner.image,
      title: banner.title,
      subtitle: banner.subtitle,
      buttonText: banner.buttonText,
      linkUrl: banner.linkUrl,
      image: customerImageUrl(banner.image),
    }))
    .filter((slide) => slide.image);

  if (managedSlides.length) return managedSlides;

  return EDITORIAL_PHOTOS.map((photo) => ({
    id: photo.src,
    title: 'Find Your Perfect Stay Across India',
    subtitle: 'Discover beautiful hotels, unforgettable destinations and stays that feel like home.',
    buttonText: 'Find a Stay',
    linkUrl: '/hotels',
    image: photo.src,
    credit: photo,
  }));
}

export function getHeroImages(home) {
  return getHeroSlides(home).map((slide) => slide.image);
}
