import { customerImageUrl } from './media.js';
import amargosaHotel from '../../assets/customer/hotel-amargosa.jpg';
import laosBungalows from '../../assets/customer/hotel-bungalows-laos.jpg';
import singaporeHotel from '../../assets/customer/singapore-hotel-cityscape.jpg';
import comfortInnLobby from '../../assets/customer/hotel-lobby-comfort-inn.jpg';
import decoHotelLobby from '../../assets/customer/hotel-lobby-deco-canberra.jpg';
import amantakaSuite from '../../assets/customer/amantaka-luxury-suite-2560.jpg';
import riffSuite from '../../assets/customer/riff-hotel-suite-2560.jpg';
import kruisherenRoom from '../../assets/customer/kruisherenhotel-room-2-2560.jpg';
import luxuryHotelBedroom from '../../assets/customer/luxury-hotel-bedroom.jpg';

export const EDITORIAL_PHOTOS = [
  {
    src: decoHotelLobby,
    title: 'Deco Hotel lobby in Canberra',
    artist: 'Explorer8GgN$!&',
    source: 'https://commons.wikimedia.org/wiki/File:Deco_Hotel_in_Canberra.jpg',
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
];

export const ABOUT_EDITORIAL_PHOTO = EDITORIAL_PHOTOS[1];

export const DEFAULT_HERO_PHOTO = {
  src: luxuryHotelBedroom,
  title: 'Deluxe room with Marina Bay view at The Ritz-Carlton Millenia Singapore',
  artist: 'Cherylsh.ng for The Ritz-Carlton, Millenia Singapore',
  source: 'https://commons.wikimedia.org/wiki/File:Deluxe_room_with_Marina_Bay_view,_The_Ritz-Carlton_Millenia_Singapore_-_20110722.jpg',
  license: 'CC BY-SA 3.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
  adaptation: 'Cropped for the hero; dark overlay applied',
};

export const FALLBACK_HERO_PHOTOS = [
  DEFAULT_HERO_PHOTO,
  {
    src: amantakaSuite,
    title: 'Canopy bed of Amantaka Suite in Luang Prabang',
    artist: 'Basile Morin',
    source: 'https://commons.wikimedia.org/wiki/File:Canopy_bed_of_Amantaka_Suite_in_Amantaka_luxury_Resort_%26_Hotel_in_Luang_Prabang_Laos.jpg',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    adaptation: 'Cropped for the hero; dark overlay applied',
  },
  {
    src: riffSuite,
    title: 'Riff Hotel 5-star resort suite bedroom in Sri Lanka',
    artist: 'Xandrium',
    source: 'https://commons.wikimedia.org/wiki/File:Thiranagama_Sri_Lanka_Riff_Hotel_5-star_resort_Suite_bedroom.jpg',
    license: 'CC0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    adaptation: 'Cropped for the hero; dark overlay applied',
  },
  {
    src: kruisherenRoom,
    title: 'Kruisherenhotel hotel room',
    artist: 'Kleon3',
    source: 'https://commons.wikimedia.org/wiki/File:Kruisherenhotel,_hotel_room_2.jpg',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    adaptation: 'Cropped for the hero; dark overlay applied',
  },
];

export const DEFAULT_HERO_INTERVAL = 4500;
export const DEFAULT_HERO_TITLE = 'Stay Smart. Stay Comfortable.\nOnly at HotelUpWala';
export const DEFAULT_HERO_SUBTITLE = 'Discover the best hotels across India with premium service and great prices.';

export function getHeroSlides(home) {
  const defaultTitle = home?.heroTitle?.trim() || DEFAULT_HERO_TITLE;
  const defaultSubtitle = home?.heroSubtitle?.trim() || DEFAULT_HERO_SUBTITLE;

  const managedSlides = (home?.banners || [])
    .filter((banner) => banner.active === true && banner.placement === 'hero')
    .map((banner) => ({
      id: banner.id || banner._id || banner.image,
      title: banner.title || defaultTitle,
      subtitle: banner.subtitle || defaultSubtitle,
      buttonText: banner.buttonText,
      linkUrl: banner.linkUrl,
      image: customerImageUrl(banner.image),
    }))
    .filter((slide) => slide.image);

  if (managedSlides.length) return managedSlides;

  return FALLBACK_HERO_PHOTOS.map((photo) => ({
    id: photo.src,
    title: defaultTitle,
    subtitle: defaultSubtitle,
    buttonText: '',
    linkUrl: '/hotels',
    image: photo.src,
    credit: photo,
  }));
}

export function getHeroImages(home) {
  return getHeroSlides(home).map((slide) => slide.image);
}
