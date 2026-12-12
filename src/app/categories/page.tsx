'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { SERVICE_GROUPS, getHrefForCategoryItem, SERVICE_SYNONYMS } from '../../lib/searchData';

function getGroupHref(title: string): string {
  const cleanTitle = title.toLowerCase();
  if (cleanTitle.includes('travel') || cleanTitle.includes('transport')) return '/travel-transport';
  if (cleanTitle.includes('stay') || cleanTitle.includes('accommodation') || cleanTitle.includes('accomodation')) return '/stay-accommodation';
  if (cleanTitle.includes('entertainment') || cleanTitle.includes('events')) return '/entertainment-events';
  if (cleanTitle.includes('sports') || cleanTitle.includes('turf')) return '/sports-turf';
  if (cleanTitle.includes('lifestyle') || cleanTitle.includes('local')) return '/lifestyle-local';
  if (cleanTitle.includes('business') || cleanTitle.includes('professional')) return '/business-professional';
  if (cleanTitle.includes('religious') || cleanTitle.includes('government')) return '/religious-government';
  if (cleanTitle.includes('rental') || cleanTitle.includes('equipment')) return '/rental-equipment';
  if (cleanTitle.includes('personal') || cleanTitle.includes('misc') || cleanTitle.includes('miscellaneous')) return '/personal-misc';
  return '/travel-transport';
}

interface SearchableService {
  name: string;
  emoji: string;
  groupTitle: string;
  href: string;
}

// Flat list of all categories for autocomplete search
const ALL_SEARCHABLE_SERVICES: SearchableService[] = SERVICE_GROUPS.flatMap((group) =>
  group.subcategories.flatMap((subcat) =>
    subcat.items.map((item) => ({
      name: item.name,
      emoji: item.emoji,
      groupTitle: group.title,
      href: getHrefForCategoryItem(group.title, item.name),
    }))
  )
);

const SERVICE_IMAGE_MAP: Record<string, string> = {
  // Travel
  'Bus Booking': '/images/categories/travel/bus.jpg?v=3',
  'Train Booking': '/images/categories/travel/train.jpg?v=3',
  'Metro Booking': '/images/categories/travel/metro.jpg?v=3',
  'Flight Booking': '/images/categories/travel/flight.jpg?v=3',
  'Ferry / Boat Booking': '/images/categories/travel/ferry.jpg?v=3',
  'Shuttle / Van Booking': '/images/categories/travel/shuttle.jpg?v=3',
  'Helicopter Booking (Premium)': '/images/categories/travel/helicopter.jpg?v=3',
  'Cab / Taxi Booking': '/images/categories/travel/cab.jpg?v=3',
  'Bike Rental': '/images/categories/travel/bike-rental.jpg?v=3',
  'Self-Drive Car Rental': '/images/categories/travel/car-rental.jpg?v=3',

  // Stay
  'Hotel Booking': '/images/categories/stay/hotel.jpg',
  'Resort Booking': '/images/categories/stay/resort.jpg',
  'Homestay / Villa': '/images/categories/stay/villa.jpg',
  'Hostel Booking': '/images/categories/stay/hostel.jpg',
  'Camping Booking': '/images/categories/stay/camping.jpg',

  // Entertainment
  'Cinema / Movie Tickets': '/images/categories/entertainment/cinema.jpg',
  'Theatre Shows': '/images/categories/entertainment/theatre.jpg',
  'Concert Tickets': '/images/categories/entertainment/concerts.jpg',
  'Events & Festivals': '/images/categories/entertainment/events.jpg',
  'Exhibition Entry': '/images/categories/entertainment/exhibitions.jpg',
  'Workshops / Classes': '/images/categories/entertainment/workshops.jpg',
  'Gaming Arena Booking': '/images/categories/entertainment/gaming.jpg',

  // Sports
  'Football Turf': '/images/categories/sports/football.jpg',
  'Cricket Ground': '/images/categories/sports/cricket.jpg',
  'Badminton Court': '/images/categories/sports/badminton.jpg',
  'Tennis Court': '/images/categories/sports/tennis.jpg',
  'Basketball Court': '/images/categories/sports/basketball.jpg',
  'Swimming Pool Slots': '/images/categories/sports/swimming.jpg',
  'Indoor Play Arena': '/images/categories/sports/play-arena.jpg',

  // Lifestyle
  'Restaurant Table Reservation': '/images/categories/lifestyle/dining.jpg',
  'Salon / Spa Appointment': '/images/categories/lifestyle/salon.jpg',
  'Spa & Wellness Treatments': '/images/categories/lifestyle/spa.jpg',
  'Gym Booking': '/images/categories/lifestyle/gym.jpg',
  'Yoga Booking': '/images/categories/lifestyle/yoga.jpg',
  'Gym / Yoga Slot Booking': '/images/categories/lifestyle/yoga.jpg',
  'Doctor Appointment': '/images/categories/lifestyle/doctor.jpg',
  'Electrician Booking': '/images/categories/lifestyle/electrician.jpg',
  'Plumber Booking': '/images/categories/lifestyle/plumber.jpg',
  'Cleaning Service': '/images/categories/lifestyle/cleaning.jpg',
  'Technician Service': '/images/categories/lifestyle/technician.jpg',
  'Studio Booking': '/images/categories/lifestyle/studio.jpg',

  // Business
  'Co-working Space': '/images/categories/business/coworking.jpg',
  'Meeting Room': '/images/categories/business/meeting-room.jpg',
  'Podcast Studio': '/images/categories/business/podcast.jpg',
  'Conference Hall': '/images/categories/business/conference.jpg',
  'Training Sessions': '/images/categories/business/training.jpg',

  // Religious
  'Temple Darshan Booking': '/images/categories/religious/darshan.jpg',
  'Pooja Slot Booking': '/images/categories/religious/pooja.jpg',
  'Pilgrimage Packages': '/images/categories/religious/pilgrimage.jpg',

  // Equipment Rentals
  'Cycle Rental': '/images/categories/equipment/cycle-rental.jpg',
  'Sports Bike Rental': '/images/categories/equipment/sports-bike.jpg',
  'Camera Rental': '/images/categories/equipment/camera.jpg',
  'Sound System Rental': '/images/categories/equipment/sound-system.jpg',
  'Event Equipment Rental': '/images/categories/equipment/event-equip.jpg',

  // Personal Services
  'Pet Grooming Appointment': '/images/categories/personal/pet-grooming.jpg',
  'Babysitting Service': '/images/categories/personal/babysitting.jpg',
  'Elder Care Service': '/images/categories/personal/elder-care.jpg',
  'Event Organizer Booking': '/images/categories/personal/event-organizer.jpg'
};

function getServiceImage(name: string): string {
  if (SERVICE_IMAGE_MAP[name]) {
    return SERVICE_IMAGE_MAP[name];
  }
  return 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=600&auto=format&fit=crop&q=80';
}

function getServiceIcon(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('bus')) return 'directions_bus';
  if (n.includes('train')) return 'train';
  if (n.includes('flight')) return 'flight';
  if (n.includes('ferry') || n.includes('boat')) return 'directions_boat';
  if (n.includes('shuttle')) return 'airport_shuttle';
  if (n.includes('helicopter')) return 'flight_takeoff';
  if (n.includes('cab') || n.includes('taxi')) return 'local_taxi';
  if (n.includes('bike')) return 'two_wheeler';
  if (n.includes('car rental') || n.includes('self-drive')) return 'directions_car';
  if (n.includes('hotel')) return 'hotel';
  if (n.includes('resort')) return 'beach_access';
  if (n.includes('villa') || n.includes('homestay')) return 'holiday_village';
  if (n.includes('hostel')) return 'bed';
  if (n.includes('camping')) return 'deck';
  if (n.includes('cinema') || n.includes('movie')) return 'movie';
  if (n.includes('theatre')) return 'theater_comedy';
  if (n.includes('concert')) return 'music_note';
  if (n.includes('event') || n.includes('festival')) return 'festival';
  if (n.includes('exhibition')) return 'museum';
  if (n.includes('workshop')) return 'palette';
  if (n.includes('gaming')) return 'sports_esports';
  if (n.includes('football') || n.includes('turf')) return 'sports_soccer';
  if (n.includes('cricket')) return 'sports_cricket';
  if (n.includes('badminton')) return 'sports_tennis';
  if (n.includes('tennis')) return 'sports_tennis';
  if (n.includes('basketball')) return 'sports_basketball';
  if (n.includes('swimming')) return 'pool';
  if (n.includes('play arena')) return 'toys';
  if (n.includes('restaurant') || n.includes('dining')) return 'restaurant';
  if (n.includes('salon') || n.includes('spa')) return 'spa';
  if (n.includes('gym')) return 'fitness_center';
  if (n.includes('yoga')) return 'self_improvement';
  if (n.includes('doctor')) return 'medical_services';
  if (n.includes('electrician')) return 'electrical_services';
  if (n.includes('plumber')) return 'plumbing';
  if (n.includes('cleaning')) return 'cleaning_services';
  if (n.includes('technician')) return 'build';
  if (n.includes('studio') && !n.includes('podcast')) return 'camera_alt';
  if (n.includes('co-working') || n.includes('coworking')) return 'laptop_mac';
  if (n.includes('meeting')) return 'meeting_room';
  if (n.includes('podcast')) return 'mic';
  if (n.includes('conference')) return 'groups';
  if (n.includes('training')) return 'model_training';
  if (n.includes('darshan') || n.includes('temple')) return 'temple_hindu';
  if (n.includes('pooja')) return 'self_improvement';
  if (n.includes('pilgrimage')) return 'directions_walk';
  if (n.includes('cycle')) return 'directions_bike';
  if (n.includes('camera')) return 'photo_camera';
  if (n.includes('sound')) return 'speaker';
  if (n.includes('equipment')) return 'construction';
  if (n.includes('pet')) return 'pets';
  if (n.includes('babysitting')) return 'child_care';
  if (n.includes('elder')) return 'elderly';
  if (n.includes('organizer')) return 'event';
  return 'category';
}

function getServicePrice(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('bus')) return 'From ₹450';
  if (n.includes('train')) return 'From ₹120';
  if (n.includes('metro')) return 'From ₹20';
  if (n.includes('flight')) return 'From ₹3,500';
  if (n.includes('ferry')) return 'From ₹250';
  if (n.includes('shuttle')) return 'From ₹60';
  if (n.includes('helicopter')) return 'From ₹15,000';
  if (n.includes('cab') || n.includes('taxi')) return 'From ₹12/km';
  if (n.includes('bike')) return 'From ₹30/hr';
  if (n.includes('car rental')) return 'From ₹1,200/day';
  if (n.includes('hotel')) return 'From ₹1,500/night';
  if (n.includes('resort')) return 'From ₹4,500/night';
  if (n.includes('villa')) return 'From ₹8,000/night';
  if (n.includes('hostel')) return 'From ₹400/night';
  if (n.includes('camping')) return 'From ₹1,800/night';
  if (n.includes('cinema') || n.includes('movie')) return 'From ₹150';
  if (n.includes('theatre')) return 'From ₹300';
  if (n.includes('concert')) return 'From ₹999';
  if (n.includes('event') || n.includes('festival')) return 'From ₹499';
  if (n.includes('exhibition')) return 'From ₹100';
  if (n.includes('workshop')) return 'From ₹500';
  if (n.includes('gaming')) return 'From ₹150/hr';
  if (n.includes('turf')) return 'From ₹800/hr';
  if (n.includes('cricket')) return 'From ₹1,000/hr';
  if (n.includes('badminton')) return 'From ₹250/hr';
  if (n.includes('tennis')) return 'From ₹400/hr';
  if (n.includes('basketball')) return 'From ₹350/hr';
  if (n.includes('swimming')) return 'From ₹150/slot';
  if (n.includes('play arena')) return 'From ₹300/entry';
  if (n.includes('dining') || n.includes('restaurant')) return 'Free Reservation';
  if (n.includes('salon') || n.includes('spa')) return 'From ₹299';
  if (n.includes('gym')) return 'From ₹299/day';
  if (n.includes('yoga')) return 'From ₹399/batch';
  if (n.includes('doctor')) return 'From ₹400/visit';
  if (n.includes('electrician') || n.includes('plumber') || n.includes('cleaning') || n.includes('technician')) return 'From ₹199';
  if (n.includes('studio') || n.includes('podcast')) return 'From ₹500/hr';
  if (n.includes('coworking') || n.includes('co-working')) return 'From ₹200/day';
  if (n.includes('meeting')) return 'From ₹400/hr';
  if (n.includes('conference')) return 'From ₹5,000/day';
  if (n.includes('darshan')) return 'From ₹300';
  if (n.includes('pooja')) return 'From ₹150';
  if (n.includes('pilgrimage')) return 'From ₹2,500';
  if (n.includes('rental')) return 'From ₹99/day';
  return 'From ₹299';
}

interface CategoryTheme {
  border: string;
  glow: string;
  badge: string;
  text: string;
  gradient: string;
}

const CATEGORY_THEMES: Record<string, CategoryTheme> = {
  'Travel': {
    border: 'group-hover:border-sky-500/40',
    glow: 'group-hover:shadow-[0_0_20px_rgba(56,189,248,0.25)]',
    badge: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
    text: 'group-hover:text-sky-400',
    gradient: 'from-sky-500/20 to-transparent'
  },
  'Stay & Accomodation': {
    border: 'group-hover:border-amber-500/40',
    glow: 'group-hover:shadow-[0_0_20px_rgba(245,158,11,0.25)]',
    badge: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    text: 'group-hover:text-amber-400',
    gradient: 'from-amber-500/20 to-transparent'
  },
  'Entertainment': {
    border: 'group-hover:border-fuchsia-500/40',
    glow: 'group-hover:shadow-[0_0_20px_rgba(217,70,239,0.25)]',
    badge: 'bg-fuchsia-500/10 text-fuchsia-400 border-fuchsia-500/20',
    text: 'group-hover:text-fuchsia-400',
    gradient: 'from-fuchsia-500/20 to-transparent'
  },
  'Sports': {
    border: 'group-hover:border-emerald-500/40',
    glow: 'group-hover:shadow-[0_0_20px_rgba(16,185,129,0.25)]',
    badge: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    text: 'group-hover:text-emerald-400',
    gradient: 'from-emerald-500/20 to-transparent'
  },
  'Lifestyle Services': {
    border: 'group-hover:border-rose-500/40',
    glow: 'group-hover:shadow-[0_0_20px_rgba(244,63,94,0.25)]',
    badge: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
    text: 'group-hover:text-rose-400',
    gradient: 'from-rose-500/20 to-transparent'
  },
  'Business': {
    border: 'group-hover:border-cyan-500/40',
    glow: 'group-hover:shadow-[0_0_20px_rgba(6,182,212,0.25)]',
    badge: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
    text: 'group-hover:text-cyan-400',
    gradient: 'from-cyan-500/20 to-transparent'
  },
  'Religious Services': {
    border: 'group-hover:border-orange-500/40',
    glow: 'group-hover:shadow-[0_0_20px_rgba(249,115,22,0.25)]',
    badge: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
    text: 'group-hover:text-orange-400',
    gradient: 'from-orange-500/20 to-transparent'
  },
  'Equipment Rentals': {
    border: 'group-hover:border-lime-500/40',
    glow: 'group-hover:shadow-[0_0_20px_rgba(132,204,22,0.25)]',
    badge: 'bg-lime-500/10 text-lime-400 border-lime-500/20',
    text: 'group-hover:text-lime-400',
    gradient: 'from-lime-500/20 to-transparent'
  },
  'Personal Services': {
    border: 'group-hover:border-indigo-500/40',
    glow: 'group-hover:shadow-[0_0_20px_rgba(99,102,241,0.25)]',
    badge: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
    text: 'group-hover:text-indigo-400',
    gradient: 'from-indigo-500/20 to-transparent'
  }
};


function getServiceBookingMode(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('bus') || n.includes('train') || n.includes('ferry') || n.includes('boat') || n.includes('shuttle') || n.includes('cinema') || n.includes('movie') || n.includes('theatre') || n.includes('concert')) return 'Seat Selection';
  if (n.includes('metro') || n.includes('festival') || n.includes('exhibition') || n.includes('workshop') || n.includes('class') || n.includes('gym') || n.includes('fitness') || n.includes('yoga')) return 'Ticket / Pass';
  if (n.includes('flight') || n.includes('cab') || n.includes('taxi') || n.includes('doctor') || n.includes('clinic') || n.includes('dental') || n.includes('diagnostic') || n.includes('lab') || n.includes('therapy') || n.includes('counsel')) return 'Date & Time';
  if (n.includes('hotel') || n.includes('resort') || n.includes('villa') || n.includes('homestay') || n.includes('hostel') || n.includes('camping')) return 'Room Selection';
  if (n.includes('bike') || n.includes('car rental') || n.includes('self-drive') || n.includes('equipment') || n.includes('camera') || n.includes('audio') || n.includes('rental') || n.includes('desk') || n.includes('meeting') || n.includes('coworking') || n.includes('studio') || n.includes('office')) return 'Duration Based';
  if (n.includes('restaurant') || n.includes('dining')) return 'Table Reservation';
  if (n.includes('darshan')) return 'Darshan Slot';
  if (n.includes('helicopter') || n.includes('pet') || n.includes('babysit') || n.includes('care') || n.includes('cleaning') || n.includes('repair')) return 'Request Based';
  if (n.includes('gaming') || n.includes('football') || n.includes('turf') || n.includes('cricket') || n.includes('badminton') || n.includes('tennis') || n.includes('basketball') || n.includes('swimming') || n.includes('play arena') || n.includes('indoor play') || n.includes('salon') || n.includes('spa') || n.includes('pooja') || n.includes('prayer')) return 'Slot Selection';
  return 'Slot Selection';
}

function getBookingButtonLabel(mode: string): string {
  switch (mode) {
    case 'Seat Selection':
      return 'Book Seat';
    case 'Ticket / Pass':
      return 'Get Ticket';
    case 'Date & Time':
      return 'Book Now';
    case 'Room Selection':
      return 'Book Room';
    case 'Duration Based':
      return 'Rent Now';
    case 'Table Reservation':
      return 'Book Table';
    case 'Darshan Slot':
      return 'Book Darshan';
    case 'Request Based':
      return 'Request';
    default:
      return 'Book Slot';
  }
}

function getServiceSubtitle(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('bus')) return 'State & private bus routes';
  if (n.includes('train')) return 'Express & passenger schedules';
  if (n.includes('metro')) return 'Urban metro rail tickets';
  if (n.includes('flight')) return 'Domestic & international routes';
  if (n.includes('ferry') || n.includes('boat')) return 'Scenic waterways & cruises';
  if (n.includes('shuttle')) return 'Convenient local route shuttles';
  if (n.includes('helicopter')) return 'Fast luxury charter travel';
  if (n.includes('cab') || n.includes('taxi')) return 'On-demand cabs & drivers';
  if (n.includes('bike')) return 'Hourly & daily rentals';
  if (n.includes('car rental') || n.includes('self-drive')) return 'Premium self-drive fleets';
  if (n.includes('hotel')) return 'Boutique & premium rooms';
  if (n.includes('resort')) return 'Beachfront & hill getaways';
  if (n.includes('villa') || n.includes('homestay')) return 'Private luxury villas';
  if (n.includes('hostel')) return 'Backpacker & social stays';
  if (n.includes('camping')) return 'Outdoor luxury glamping';
  if (n.includes('cinema') || n.includes('movie')) return 'Blockbuster movie tickets';
  if (n.includes('theatre')) return 'Live drama & music plays';
  if (n.includes('concert')) return 'Major local & global bands';
  if (n.includes('events & festival') || n.includes('festival')) return 'Art exhibitions & carnivals';
  if (n.includes('exhibition')) return 'Museum & gallery shows';
  if (n.includes('workshop') || n.includes('class')) return 'Skill & creative learning';
  if (n.includes('gaming')) return 'Console & PC slots';
  if (n.includes('football') || n.includes('turf')) return 'Fifa-grade synthetic turfs';
  if (n.includes('cricket')) return 'Nets & pitch bookings';
  if (n.includes('badminton')) return 'Indoor synthetic courts';
  if (n.includes('tennis')) return 'Clay & hard court slots';
  if (n.includes('basketball')) return 'Standard indoor courts';
  if (n.includes('swimming')) return 'Olympic-sized public pools';
  if (n.includes('play arena') || n.includes('indoor play')) return 'Climbing & adventure park';
  if (n.includes('restaurant') || n.includes('dining')) return 'Table reservation & menus';
  if (n.includes('salon') || n.includes('spa')) return 'Styling, massage & therapies';
  if (n.includes('gym')) return 'Weights floor, cardio & PT';
  if (n.includes('yoga')) return 'Shala batches & meditation';
  if (n.includes('doctor')) return 'Consult general & specialists';
  if (n.includes('electrician')) return 'House wiring & repairs';
  if (n.includes('plumber')) return 'Leak fixes & installations';
  if (n.includes('cleaning')) return 'Deep home cleaning services';
  if (n.includes('technician')) return 'AC & appliance maintenance';
  if (n.includes('studio') && !n.includes('podcast')) return 'Photoshoot & video spaces';
  if (n.includes('co-working') || n.includes('coworking')) return 'Hot desks & dedicated cabins';
  if (n.includes('meeting')) return 'Smart screens & whiteboard';
  if (n.includes('podcast')) return 'Pro microphones & soundboard';
  if (n.includes('conference')) return 'Seminars & business events';
  if (n.includes('training')) return 'Classrooms & workshops';
  if (n.includes('darshan')) return 'Fast-track temple entry';
  if (n.includes('pooja')) return 'Traditional archana rituals';
  if (n.includes('pilgrimage')) return 'Guided religious journeys';
  if (n.includes('cycle')) return 'Eco gear & cycles';
  if (n.includes('camera')) return 'DSL & mirrorless gear';
  if (n.includes('sound')) return 'DJ speakers & mics';
  if (n.includes('equipment')) return 'Catering & seating rental';
  if (n.includes('pet')) return 'Baths, clips & nail trims';
  if (n.includes('babysitting')) return 'Trusted child care services';
  if (n.includes('elder')) return 'Assisted care & companions';
  if (n.includes('organizer')) return 'Parties, birthdays & weddings';
  return 'Reserve slots instantly';
}

import { motion } from 'framer-motion';
import Image from 'next/image';
import {
  Sparkles, ArrowRight, Compass, Search, SlidersHorizontal, ChevronRight
} from 'lucide-react';

function CategoriesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeGroup, setActiveGroup] = useState<string>('ALL');
  const [searchFilter, setSearchFilter] = useState<string>('');
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const groupParam = searchParams.get('group');
    if (groupParam) {
      const matched = SERVICE_GROUPS.find(
        (g) => g.title.toLowerCase() === groupParam.toLowerCase()
      );
      if (matched) {
        setActiveGroup(matched.title);
        setSearchFilter('');
        setTimeout(() => {
          listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 120);
      }
    }
  }, [searchParams]);

  const handleSelectCategory = (tag: string) => {
    const nextGroup = activeGroup === tag && tag !== 'ALL' ? 'ALL' : tag;
    setActiveGroup(nextGroup);

    // Smoothly scroll down to the filtered list section so user sees immediate results
    setTimeout(() => {
      if (listRef.current) {
        listRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 50);
  };

  const visibleGroups = (activeGroup === 'ALL'
    ? SERVICE_GROUPS
    : SERVICE_GROUPS.filter(g => g.title === activeGroup)
  ).map(group => {
    if (!searchFilter.trim()) return group;
    const query = searchFilter.toLowerCase().trim();
    const filteredSubs = group.subcategories.map(sub => ({
      ...sub,
      items: sub.items.filter(item => {
        const itemName = item.name.toLowerCase();
        const groupTitle = group.title.toLowerCase();
        const subName = sub.name.toLowerCase();

        // 1. Direct match on item name, category or group
        if (itemName.includes(query) || groupTitle.includes(query) || subName.includes(query)) {
          return true;
        }

        // 2. Intelligent Synonym & Alternative Keywords Match
        const synonyms = SERVICE_SYNONYMS[item.name] || [];
        if (synonyms.some(syn => syn.includes(query) || query.includes(syn))) {
          return true;
        }

        return false;
      })
    })).filter(sub => sub.items.length > 0);

    return {
      ...group,
      subcategories: filteredSubs
    };
  }).filter(group => group.subcategories.length > 0);

  // Collect items strictly based on activeGroup or query
  const allFilteredItems = visibleGroups.flatMap(group =>
    group.subcategories.flatMap(sub =>
      sub.items.map((it: any) => ({
        ...it,
        groupTitle: group.title,
        groupIcon: group.icon,
        subCategoryName: sub.name,
      }))
    )
  );

  // Bento Primary Highlights - Exact Reference Styling
  interface BentoCategory {
    title: string;
    tag: string;
    iconSrc: string;
    desc: string;
    badge: string;
    badgeClass: string;
    bgGlow: string;
  }

  const BENTO_CATEGORIES: BentoCategory[] = [
    {
      title: 'All Services',
      tag: 'ALL',
      iconSrc: '/images/user_icons/all-services.png',
      desc: 'Browse entire directory',
      badge: '55 TOTAL',
      badgeClass: 'bg-[#0a3161]/10 dark:bg-blue-950/60 text-[#0a3161] dark:text-blue-300 border-[#0a3161]/20 dark:border-blue-800',
      bgGlow: 'from-[#0a3161]/10 via-[#0a3161]/3 to-transparent',
    },
    {
      title: 'Travel & Cabs',
      tag: 'Travel',
      iconSrc: '/images/user_icons/travel-cabs.png',
      desc: 'Rides, flights & buses',
      badge: '10 SERVICES',
      badgeClass: 'bg-[#e0f2fe] dark:bg-sky-950/60 text-[#0284c7] dark:text-sky-300 border-[#bae6fd] dark:border-sky-800',
      bgGlow: 'from-sky-500/10 via-sky-500/3 to-transparent',
    },
    {
      title: 'Stay & Accommodation',
      tag: 'Stay & Accommodation',
      iconSrc: '/images/user_icons/stay-accommodation.png',
      desc: 'Resorts, Villas & homestays',
      badge: '5 TYPES',
      badgeClass: 'bg-[#e0f2fe] dark:bg-blue-950/60 text-[#0a3161] dark:text-blue-300 border-[#bae6fd] dark:border-blue-800',
      bgGlow: 'from-blue-500/10 via-blue-500/3 to-transparent',
    },
    {
      title: 'Sports & Turfs',
      tag: 'Sports',
      iconSrc: '/images/user_icons/sports-turfs.png',
      desc: 'Football, cricket & courts',
      badge: '7 ARENAS',
      badgeClass: 'bg-[#dcfce7] dark:bg-emerald-950/60 text-[#16a34a] dark:text-emerald-300 border-[#bbf7d0] dark:border-emerald-800',
      bgGlow: 'from-emerald-500/10 via-emerald-500/3 to-transparent',
    },
    {
      title: 'Entertainment',
      tag: 'Entertainment',
      iconSrc: '/images/user_icons/entertainment.png',
      desc: 'Cinema, concerts & events',
      badge: '7 SHOWS',
      badgeClass: 'bg-[#f0f4ff] dark:bg-indigo-950/60 text-[#3730a3] dark:text-indigo-300 border-[#c7d2fe] dark:border-indigo-800',
      bgGlow: 'from-indigo-500/10 via-indigo-500/3 to-transparent',
    },
    {
      title: 'Lifestyle & Spa',
      tag: 'Lifestyle Services',
      iconSrc: '/images/user_icons/lifestyle-spa.png',
      desc: 'Dining, wellness & beauty',
      badge: '10 BOOKINGS',
      badgeClass: 'bg-[#ccfbf1] dark:bg-teal-950/60 text-[#0d9488] dark:text-teal-300 border-[#99f6e4] dark:border-teal-800',
      bgGlow: 'from-teal-500/10 via-teal-500/3 to-transparent',
    },
    {
      title: 'Coworking & Office',
      tag: 'Business',
      iconSrc: '/images/user_icons/coworking-office.png',
      desc: 'Desks, meeting & studios',
      badge: '5 WORKSPACES',
      badgeClass: 'bg-[#f0f9ff] dark:bg-sky-950/60 text-[#0369a1] dark:text-sky-300 border-[#bae6fd] dark:border-sky-800',
      bgGlow: 'from-sky-500/10 via-sky-500/3 to-transparent',
    },
    {
      title: 'Religious Places',
      tag: 'Religious Services',
      iconSrc: '/images/user_icons/darshan-pooja.png',
      desc: 'Temples, Churches & Dargahs',
      badge: '2 PASSES',
      badgeClass: 'bg-[#eff6ff] dark:bg-blue-950/60 text-[#1d4ed8] dark:text-blue-300 border-[#bfdbfe] dark:border-blue-800',
      bgGlow: 'from-blue-500/10 via-blue-500/3 to-transparent',
    },
    {
      title: 'Equipment Rentals',
      tag: 'Equipment Rentals',
      iconSrc: '/images/user_icons/equipment-rentals-v2.png',
      desc: 'Bikes, cameras & audio',
      badge: '5 RENTALS',
      badgeClass: 'bg-[#e0f2fe] dark:bg-sky-950/60 text-[#0284c7] dark:text-sky-300 border-[#bae6fd] dark:border-sky-800',
      bgGlow: 'from-sky-500/10 via-sky-500/3 to-transparent',
    },
    {
      title: 'Personal Services',
      tag: 'Personal Services',
      iconSrc: '/images/user_icons/personal-services-v2.png',
      desc: 'Pet groom, care & babysit',
      badge: '4 SERVICES',
      badgeClass: 'bg-[#f1f5f9] dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
      bgGlow: 'from-slate-500/10 via-slate-500/3 to-transparent',
    },
  ];

  return (
    <main className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] transition-colors duration-300 relative overflow-hidden pb-16 pt-[104px] md:pt-[110px]">
      {/* Ambient Backdrop */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-64 bg-gradient-to-b from-[#0a3161]/10 dark:from-[#ff6325]/10 via-[#0a3161]/5 to-transparent blur-3xl pointer-events-none -z-10" />

      <div className="w-full px-4 md:px-8 lg:px-12">

        {/* ── BENTO TOP SECTION ─────────────────────────────────── */}
        <div className="pt-3 pb-6 space-y-4">

          {/* Header Row */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-[10px] font-bold text-[color:var(--color-primary)] uppercase tracking-widest mb-2 px-3 py-1 rounded-full bg-[color:var(--color-primary)]/10 border border-[color:var(--color-primary)]/20 shadow-2xs">
                <Compass size={13} className="text-[color:var(--color-primary)] animate-spin-slow" />
                <span>All Categories &amp; Services</span>
              </div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[color:var(--color-on-surface)] flex items-center gap-3">
                <span>Categories</span>
                <span className="text-xs font-bold text-[color:var(--color-outline)] px-2.5 py-0.5 rounded-full bg-black/5 dark:bg-white/10 border border-black/5 dark:border-white/10">
                  55 Services Listed
                </span>
              {activeGroup !== 'ALL' && (
                  <span className="text-xs font-bold text-[color:var(--color-primary)] px-2.5 py-0.5 rounded-full bg-[color:var(--color-primary)]/10 border border-[color:var(--color-primary)]/20 flex items-center gap-1.5 shadow-2xs">
                    <span>Active: {activeGroup}</span>
                    <button
                      onClick={() => setActiveGroup('ALL')}
                      className="hover:opacity-75 ml-0.5 font-black text-xs cursor-pointer"
                      title="Clear filter"
                    >
                      ✕
                    </button>
                  </span>
                )}
              </h1>
              <p className="text-xs text-[color:var(--color-outline)] mt-1 font-medium">
                Choose a category below to instantly filter all matching bookable slots &amp; verified providers.
              </p>
            </div>

            {/* Quick Search (Apple Capsule Style) */}
            <div className="relative flex items-center w-full md:w-80 rounded-2xl border border-black/10 dark:border-white/15 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl px-3.5 py-2.5 focus-within:border-[color:var(--color-primary)] focus-within:ring-2 focus-within:ring-[color:var(--color-primary)]/30 transition-all shadow-xs shrink-0">
              <Search size={15} className="text-[color:var(--color-primary)] mr-2 shrink-0" />
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder="Search any service, turf, cab, hotel..."
                className="w-full bg-transparent text-xs text-[color:var(--color-on-surface)] placeholder-[color:var(--color-outline)]/60 outline-none font-medium"
              />
              {searchFilter && (
                <button onClick={() => setSearchFilter('')} className="text-xs text-[color:var(--color-outline)] hover:text-[color:var(--color-on-surface)] transition-colors cursor-pointer">
                  ✕
                </button>
              )}
            </div>
          </div>

          {/* ── BENTO CATEGORY CARDS GRID (Horizontal Sleek Style - Icon Left, Text Middle, Badge Top-Right) ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 pt-1">
            {BENTO_CATEGORIES.map((bento) => {
              const isSelected = activeGroup === bento.tag;

              return (
                <button
                  key={bento.title}
                  onClick={() => handleSelectCategory(bento.tag)}
                  className={`group relative p-2.5 sm:p-3 rounded-[20px] border text-left flex items-center gap-2.5 sm:gap-3 transition-all duration-200 cursor-pointer overflow-hidden min-h-[76px] sm:min-h-[82px] ${isSelected
                    ? 'bg-[#0a3161]/[0.08] dark:bg-blue-950/40 border-[#0a3161] dark:border-blue-400'
                    : 'bg-slate-50/80 dark:bg-[#121722]/80 hover:bg-slate-100 dark:hover:bg-[#171d2b] border-slate-200/80 dark:border-white/10 hover:border-[#0a3161]/40 dark:hover:border-blue-400/50'
                    }`}
                >
                  {/* Category-Specific Soft Atmospheric Gradient Wash */}
                  <div
                    className={`absolute inset-0 bg-gradient-to-br ${bento.bgGlow} pointer-events-none transition-opacity duration-300 ${isSelected ? 'opacity-80' : 'opacity-40 group-hover:opacity-70'
                      }`}
                  />

                  {/* Badge positioned at Top-Right */}
                  <div className="absolute top-2 right-2.5 z-20">
                    <span
                      className={`text-[8px] font-bold tracking-wider px-2 py-0.5 rounded-full border shrink-0 transition-all ${isSelected
                        ? 'bg-[#0a3161] dark:bg-blue-600 text-white border-[#0a3161] dark:border-blue-500'
                        : `${bento.badgeClass} border-slate-200/90 dark:border-white/15`
                        }`}
                    >
                      {bento.badge}
                    </span>
                  </div>

                  {/* Left: 3D Illustration */}
                  <div className="relative z-10 w-13 h-13 sm:w-14 sm:h-14 shrink-0 flex items-center justify-center">
                    <Image
                      src={bento.iconSrc}
                      alt={bento.title}
                      width={56}
                      height={56}
                      className="w-full h-full object-contain transition-transform duration-200 group-hover:scale-105"
                      priority
                    />
                  </div>

                  {/* Middle: Title + Description */}
                  <div className="relative z-10 flex-1 min-w-0 pr-6 pt-1">
                    <h3
                      className={`font-bold text-[12px] sm:text-[12.5px] tracking-tight leading-tight transition-colors truncate ${isSelected
                        ? 'text-[#0a3161] dark:text-blue-400 font-black'
                        : 'text-slate-800 dark:text-slate-100 group-hover:text-[#0a3161] dark:group-hover:text-blue-400'
                        }`}
                    >
                      {bento.title}
                    </h3>
                    <p className="text-[9.5px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1 font-normal">
                      {bento.desc}
                    </p>
                  </div>

                  {/* Bottom-Right: Circular Chevron Arrow */}
                  <div className="absolute bottom-2 right-2.5 z-20">
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all duration-300 ${isSelected
                        ? 'bg-[#0a3161] dark:bg-blue-600 text-white'
                        : 'bg-slate-100/90 dark:bg-white/10 text-slate-400 dark:text-slate-300 group-hover:bg-[#0a3161] dark:group-hover:bg-blue-600 group-hover:text-white'
                        }`}
                    >
                      <ChevronRight size={11} strokeWidth={2.5} />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

        </div>

        {/* ── HIGH-SPEED DIRECTORY TABLE / LIST (Apple Glass Card) ─────────────────── */}
        <div ref={listRef} className="scroll-mt-24 rounded-3xl border border-slate-200/70 bg-white shadow-[0_8px_30px_rgba(10,49,97,0.07)]">

          {/* Table Header Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between px-6 py-4 rounded-t-3xl border-b border-slate-100 bg-gradient-to-b from-white to-slate-50 gap-2">
            <div className="flex items-center gap-2.5">
              <span className="h-2 w-2 rounded-full bg-[#FF5201] animate-pulse shrink-0" />
              <h2 className="text-xs font-black uppercase tracking-wide text-slate-900 flex items-center gap-2">
                <span>Direct Booking Registry</span>
                <span className="text-[11px] text-slate-500 font-medium normal-case">
                  ({activeGroup === 'ALL' ? 'Showing all categories' : `Filtered by: ${activeGroup}`})
                </span>
              </h2>
            </div>
            <div className="flex items-center gap-3 self-start sm:self-auto">
              <Link
                href="/journeys"
                className="px-3 py-1.5 rounded-full bg-[#0A3161] hover:bg-[#08264d] text-white text-[11px] font-bold inline-flex items-center gap-1.5 shadow-xs transition-all"
              >
                <span>Connected Point</span>
                <span>→</span>
              </Link>
              {activeGroup !== 'ALL' && (
              <button
                onClick={() => setActiveGroup('ALL')}
                className="text-[11px] font-bold text-[#FF5201] hover:underline cursor-pointer self-start sm:self-auto"
              >
                Reset Filter (Show All 55 Services) &rarr;
              </button>
              )}
            </div>
          </div>

          {/* Desktop Table Headers (>= md) */}
          <div className="sticky top-0 z-10 hidden md:grid md:grid-cols-12 gap-3 px-6 py-2.5 text-[10px] font-black uppercase tracking-wider text-slate-500 border-b border-slate-100 bg-slate-50/95 backdrop-blur-xs">
            <span className="col-span-3">Service &amp; Category</span>
            <span className="col-span-2">Features &amp; Highlights</span>
            <span className="col-span-2">Booking Mode</span>
            <span className="col-span-2">Rating &amp; Reviews</span>
            <span className="col-span-1 text-right">Tariff</span>
            <span className="col-span-2 text-right">Instant Action</span>
          </div>

          {/* High-Speed List Items */}
          <div className="divide-y divide-[color:var(--color-outline-variant)]/15">
            {allFilteredItems.length === 0 ? (
              <div className="py-16 text-center text-xs text-[color:var(--color-on-surface-variant)]">
                No matching service found for "{searchFilter}". Try another keyword.
              </div>
            ) : (
              allFilteredItems.map((item: any) => {
                const serviceHref = getHrefForCategoryItem(item.groupTitle, item.name);
                const price = getServicePrice(item.name);
                const subtitle = getServiceSubtitle(item.name);
                const bookingMode = getServiceBookingMode(item.name);
                const ctaLabel = getBookingButtonLabel(bookingMode);

                const imgSrc = getServiceImage(item.name);
                const is3dIcon = imgSrc.startsWith('/images/stay_icons/') || imgSrc.startsWith('/images/sports_icons/') || imgSrc.startsWith('/images/entertainment_icons/') || imgSrc.startsWith('/images/lifestyle_icons/') || imgSrc.startsWith('/images/workspace_icons/') || imgSrc.startsWith('/images/personal_icons/') || imgSrc.startsWith('/images/travel_icons/') || imgSrc.startsWith('/images/transport/') || imgSrc.startsWith('/images/equipment_icons/') || imgSrc.startsWith('/images/religious_icons/') || imgSrc.startsWith('/images/categories/');

                return (
                  <div
                    key={`${item.groupTitle}-${item.name}`}
                    className="flex flex-col md:grid md:grid-cols-12 gap-3 px-4 sm:px-6 min-h-[76px] py-2 border-b border-slate-100 last:border-b-0 hover:bg-orange-50/40 transition-colors duration-200 items-center group"
                  >
                    {/* Col 1: Icon + Name + Group */}
                    <div className="w-full md:col-span-3 grid grid-cols-[56px_1fr] sm:grid-cols-[64px_1fr] gap-4 items-center">
                      <div className="relative shrink-0 grid place-items-center h-14 w-14 sm:h-16 sm:w-16">
                        <img
                          src={imgSrc}
                          alt={item.name}
                          width={64}
                          height={64}
                          className="h-full w-full object-contain object-center p-0.5 mix-blend-multiply transition-transform duration-200 ease-out group-hover:scale-[1.06]"
                          loading="lazy"
                        />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-extrabold text-xs text-slate-900 group-hover:text-[#FF5201] transition-colors truncate">
                          {item.name === 'Temple Darshan Booking'
                            ? 'Darshan & Visit Booking'
                            : item.name === 'Pooja Slot Booking'
                            ? 'Pooja & Prayer Booking'
                            : item.name}
                        </h3>
                        <p className="text-[10px] text-slate-500 font-medium truncate mt-0.5">
                          {item.name === 'Temple Darshan Booking'
                            ? 'Religious Places • Temples, Churches & Dargahs'
                            : item.name === 'Pooja Slot Booking'
                            ? 'Religious Places • Pooja, Mass & Offerings'
                            : `${item.groupTitle} • ${item.subCategoryName}`}
                        </p>
                      </div>
                    </div>

                    {/* Col 2: Features & Highlights */}
                    <div className="hidden md:flex md:col-span-2 items-center gap-2 text-[11px] text-slate-600 font-medium min-w-0">
                      <span className="truncate">{subtitle}</span>
                    </div>

                    {/* Col 3: Booking Mode */}
                    <div className="hidden md:flex md:col-span-2 items-center min-w-0">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200/80 text-slate-700 font-bold text-[10px] tracking-wide truncate">
                        {bookingMode}
                      </span>
                    </div>

                    {/* Col 4: Rating & Reviews */}
                    <div className="hidden md:flex md:col-span-2 items-center gap-1.5 text-[11px]">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200/70 text-amber-700 font-extrabold text-[11px]">
                        ★ 4.9
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-500 font-semibold">
                        <span className="text-emerald-600 font-bold">✓</span> (2.3k)
                      </span>
                    </div>

                    {/* Col 5: Price Tag */}
                    <div className="w-full md:col-span-1 flex items-center justify-between md:justify-end">
                      <span className="text-xs font-extrabold text-slate-900 px-2.5 py-1 rounded-xl bg-slate-100/80 border border-slate-200/70 tabular-nums">
                        {price}
                      </span>
                      <div className="md:hidden">
                        <Link
                          href={serviceHref}
                          className="px-4 py-2 rounded-xl bg-[#FF5201] hover:shadow-md active:scale-[0.98] text-white font-extrabold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer"
                        >
                          <span>{ctaLabel}</span>
                          <ArrowRight size={13} />
                        </Link>
                      </div>
                    </div>

                    {/* Col 4: Book CTA Button */}
                    <div className="hidden md:flex md:col-span-2 items-center justify-end">
                      <Link
                        href={serviceHref}
                        className="w-[144px] px-4 py-2 rounded-xl bg-[#FF5201] hover:shadow-md active:scale-[0.98] text-white font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer"
                      >
                        <span>{ctaLabel}</span>
                        <ArrowRight size={13} />
                      </Link>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

      </div>
    </main>
  );
}

export default function CategoriesPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg-base)]" />}>
      <CategoriesContent />
    </Suspense>
  );
}
