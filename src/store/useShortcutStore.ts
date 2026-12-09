import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Shortcut {
  id: string;
  label: string;
  icon: string;
  image?: string;
  actionType: 'modal' | 'link';
  actionTarget: string; // URL for link, modal ID for modal
}

export const AVAILABLE_SHORTCUTS: Shortcut[] = [
  // Travel & Transport
  { id: 'buses', label: 'Bus Booking', icon: 'directions_bus', image: '/images/categories/travel/bus.jpg', actionType: 'link', actionTarget: '/travel-transport/buses' },
  { id: 'trains', label: 'Train Booking', icon: 'train', image: '/images/categories/travel/train.jpg', actionType: 'link', actionTarget: '/travel-transport/trains' },
  { id: 'flights', label: 'Flight Booking', icon: 'flight', image: '/images/categories/travel/flight.jpg', actionType: 'link', actionTarget: '/travel-transport/flights' },
  { id: 'ferry', label: 'Ferry / Boat Booking', icon: 'directions_boat', image: '/images/categories/travel/ferry.jpg', actionType: 'link', actionTarget: '/travel-transport/ferry' },
  { id: 'shuttle', label: 'Shuttle / Van Booking', icon: 'airport_shuttle', image: '/images/categories/travel/shuttle.jpg', actionType: 'link', actionTarget: '/travel-transport/shuttle' },
  { id: 'helicopter', label: 'Helicopter Booking', icon: 'flight_takeoff', image: '/images/categories/travel/helicopter.jpg', actionType: 'link', actionTarget: '/travel-transport/helicopter' },
  { id: 'cabs', label: 'Cab / Taxi Booking', icon: 'local_taxi', image: '/images/categories/travel/cab.jpg', actionType: 'link', actionTarget: '/travel-transport/cabs' },
  { id: 'bike-rental', label: 'Bike Rental', icon: 'two_wheeler', image: '/images/categories/travel/bike-rental.jpg', actionType: 'link', actionTarget: '/travel-transport/bike-rental' },
  { id: 'car-rental', label: 'Self-Drive Car Rental', icon: 'directions_car', image: '/images/categories/travel/car-rental.jpg', actionType: 'link', actionTarget: '/travel-transport/car-rental' },

  // Stay & Accommodation
  { id: 'hotels', label: 'Hotel Booking', icon: 'hotel', image: '/images/categories/stay/hotel.jpg', actionType: 'link', actionTarget: '/home/hotels' },
  { id: 'resorts', label: 'Resort Booking', icon: 'beach_access', image: '/images/categories/stay/resort.jpg', actionType: 'link', actionTarget: '/stay-accommodation/resorts' },
  { id: 'villas', label: 'Homestay / Villa', icon: 'home', image: '/images/categories/stay/villa.jpg', actionType: 'link', actionTarget: '/stay-accommodation/villas' },
  { id: 'hostels', label: 'Hostel Booking', icon: 'bed', image: '/images/categories/stay/hostel.jpg', actionType: 'link', actionTarget: '/stay-accommodation/hostels' },
  { id: 'camping', label: 'Camping Booking', icon: 'camping', image: '/images/categories/stay/camping.jpg', actionType: 'link', actionTarget: '/stay-accommodation/camping' },

  // Entertainment & Events
  { id: 'movies', label: 'Cinema / Movie Tickets', icon: 'movie', image: '/images/categories/entertainment/cinema.jpg', actionType: 'link', actionTarget: '/entertainment-events/movies' },
  { id: 'theatre', label: 'Theatre Shows', icon: 'theater_comedy', image: '/images/categories/entertainment/theatre.jpg', actionType: 'link', actionTarget: '/entertainment-events/theatre' },
  { id: 'concerts', label: 'Concert Tickets', icon: 'music_note', image: '/images/categories/entertainment/concerts.jpg', actionType: 'link', actionTarget: '/entertainment-events/concerts' },
  { id: 'events', label: 'Events & Festivals', icon: 'festival', image: '/images/categories/entertainment/events.jpg', actionType: 'link', actionTarget: '/entertainment-events/events' },
  { id: 'exhibitions', label: 'Exhibition Entry', icon: 'local_activity', image: '/images/categories/entertainment/exhibitions.jpg', actionType: 'link', actionTarget: '/entertainment-events/exhibitions' },
  { id: 'workshops', label: 'Workshops / Classes', icon: 'palette', image: '/images/categories/entertainment/workshops.jpg', actionType: 'link', actionTarget: '/entertainment-events/workshops' },
  { id: 'gaming', label: 'Gaming Arena Booking', icon: 'sports_esports', image: '/images/categories/entertainment/gaming.jpg', actionType: 'link', actionTarget: '/entertainment-events/gaming' },

  // Sports & Turf
  { id: 'football-turf', label: 'Football Turf', icon: 'sports_soccer', image: '/images/categories/sports/football.jpg', actionType: 'link', actionTarget: '/sports-turf/football-turf' },
  { id: 'cricket-ground', label: 'Cricket Ground', icon: 'sports_cricket', image: '/images/categories/sports/cricket.jpg', actionType: 'link', actionTarget: '/sports-turf/cricket-ground' },
  { id: 'badminton', label: 'Badminton Court', icon: 'sports_tennis', image: '/images/categories/sports/badminton.jpg', actionType: 'link', actionTarget: '/sports-turf/badminton' },
  { id: 'tennis', label: 'Tennis Court', icon: 'sports_tennis', image: '/images/categories/sports/tennis.jpg', actionType: 'link', actionTarget: '/sports-turf/tennis' },
  { id: 'basketball', label: 'Basketball Court', icon: 'sports_basketball', image: '/images/categories/sports/basketball.jpg', actionType: 'link', actionTarget: '/sports-turf/basketball' },
  { id: 'swimming', label: 'Swimming Pool Slots', icon: 'pool', image: '/images/categories/sports/swimming.jpg', actionType: 'link', actionTarget: '/sports-turf/swimming' },
  { id: 'play-arena', label: 'Indoor Play Arena', icon: 'toys', image: '/images/categories/sports/play-arena.jpg', actionType: 'link', actionTarget: '/sports-turf/play-arena' },

  // Lifestyle & Local Services
  { id: 'dining', label: 'Restaurant Table Reservation', icon: 'restaurant', image: '/images/categories/lifestyle/dining.jpg', actionType: 'link', actionTarget: '/lifestyle-local/dining' },
  { id: 'salons', label: 'Salon / Spa Appointment', icon: 'content_cut', image: '/images/categories/lifestyle/salon.jpg', actionType: 'link', actionTarget: '/lifestyle-local/salons' },
  { id: 'gym-yoga', label: 'Gym / Yoga Slot Booking', icon: 'fitness_center', image: '/images/categories/lifestyle/yoga.jpg', actionType: 'link', actionTarget: '/lifestyle-local/gym-yoga' },
  { id: 'doctor', label: 'Doctor Appointment', icon: 'medical_services', image: '/images/categories/lifestyle/doctor.jpg', actionType: 'link', actionTarget: '/lifestyle-local/doctor' },
  { id: 'electrician', label: 'Electrician Booking', icon: 'bolt', image: '/images/categories/lifestyle/electrician.jpg', actionType: 'link', actionTarget: '/lifestyle-local/electrician' },
  { id: 'plumber', label: 'Plumber Booking', icon: 'plumbing', image: '/images/categories/lifestyle/plumber.jpg', actionType: 'link', actionTarget: '/lifestyle-local/plumber' },
  { id: 'cleaning', label: 'Cleaning Service', icon: 'mop', image: '/images/categories/lifestyle/cleaning.jpg', actionType: 'link', actionTarget: '/lifestyle-local/cleaning' },
  { id: 'technician', label: 'Technician Service', icon: 'build', image: '/images/categories/lifestyle/technician.jpg', actionType: 'link', actionTarget: '/lifestyle-local/technician' },
  { id: 'studio', label: 'Studio Booking', icon: 'photo_camera', image: '/images/categories/lifestyle/studio.jpg', actionType: 'link', actionTarget: '/lifestyle-local/studio' },

  // Business & Professional
  { id: 'coworking', label: 'Co-working Space', icon: 'laptop_mac', image: '/images/categories/business/coworking.jpg', actionType: 'link', actionTarget: '/business-professional/coworking' },
  { id: 'meeting-room', label: 'Meeting Room', icon: 'groups', image: '/images/categories/business/meeting-room.jpg', actionType: 'link', actionTarget: '/business-professional/meeting-room' },
  { id: 'podcast', label: 'Podcast Studio', icon: 'mic', image: '/images/categories/business/podcast.jpg', actionType: 'link', actionTarget: '/business-professional/podcast' },
  { id: 'conference', label: 'Conference Hall', icon: 'co_present', image: '/images/categories/business/conference.jpg', actionType: 'link', actionTarget: '/business-professional/conference' },
  { id: 'training', label: 'Training Sessions', icon: 'school', image: '/images/categories/business/training.jpg', actionType: 'link', actionTarget: '/business-professional/training' },

  // Religious Services
  { id: 'darshan', label: 'Temple Darshan Booking', icon: 'temple_hindu', image: '/images/categories/religious/darshan.jpg', actionType: 'link', actionTarget: '/religious-government/darshan' },
  { id: 'pooja', label: 'Pooja Slot Booking', icon: 'self_care', image: '/images/categories/religious/pooja.jpg', actionType: 'link', actionTarget: '/religious-government/pooja' },
  { id: 'pilgrimage', label: 'Pilgrimage Packages', icon: 'map', image: '/images/categories/religious/pilgrimage.jpg', actionType: 'link', actionTarget: '/religious-government/pilgrimage' },

  // Rental & Equipment Booking
  { id: 'cycle-rental', label: 'Cycle Rental', icon: 'pedal_bike', image: '/images/categories/equipment/cycle-rental.jpg', actionType: 'link', actionTarget: '/rental-equipment/cycle-rental' },
  { id: 'sports-bike', label: 'Sports Bike Rental', icon: 'motorcycle', image: '/images/categories/equipment/sports-bike.jpg', actionType: 'link', actionTarget: '/rental-equipment/sports-bike' },
  { id: 'camera', label: 'Camera Rental', icon: 'photo_camera', image: '/images/categories/equipment/camera.jpg', actionType: 'link', actionTarget: '/rental-equipment/camera' },
  { id: 'sound-system', label: 'Sound System Rental', icon: 'volume_up', image: '/images/categories/equipment/sound-system.jpg', actionType: 'link', actionTarget: '/rental-equipment/sound-system' },
  { id: 'event-equip', label: 'Event Equipment Rental', icon: 'chair', image: '/images/categories/equipment/event-equip.jpg', actionType: 'link', actionTarget: '/rental-equipment/event-equip' },

  // Personal & Miscellaneous Services
  { id: 'pet-grooming', label: 'Pet Grooming Appointment', icon: 'pets', image: '/images/categories/personal/pet-grooming.jpg', actionType: 'link', actionTarget: '/personal-misc/pet-grooming' },
  { id: 'babysitting', label: 'Babysitting Service', icon: 'baby_changing_station', image: '/images/categories/personal/babysitting.jpg', actionType: 'link', actionTarget: '/personal-misc/babysitting' },
  { id: 'elder-care', label: 'Elder Care Service', icon: 'elderly', image: '/images/categories/personal/elder-care.jpg', actionType: 'link', actionTarget: '/personal-misc/elder-care' },
  { id: 'event-organizer', label: 'Event Organizer Booking', icon: 'cake', image: '/images/categories/personal/event-organizer.jpg', actionType: 'link', actionTarget: '/personal-misc/event-organizer' },
];

export const DEFAULT_8_SHORTCUTS = [
  'buses',
  'trains',
  'flights',
  'hotels',
  'movies',
  'football-turf',
  'dining',
  'cabs',
];

export const SUBNAV_CATEGORIES = [
  { id: 'travel-transport', label: 'Travel & Transport', emoji: '✈️', href: '/travel-transport' },
  { id: 'stay-accommodation', label: 'Stay & Accommodation', emoji: '🏨', href: '/stay-accommodation' },
  { id: 'entertainment-events', label: 'Entertainment & Events', emoji: '🎥', href: '/entertainment-events' },
  { id: 'sports-turf', label: 'Sports & Turf', emoji: '⚽', href: '/sports-turf' },
  { id: 'lifestyle-local', label: 'Lifestyle Services', emoji: '💇', href: '/lifestyle-local' },
  { id: 'business-professional', label: 'Business & Professional', emoji: '🏢', href: '/business-professional' },
  { id: 'religious-government', label: 'Religious Services', emoji: '🛕', href: '/religious-government' },
  { id: 'rental-equipment', label: 'Equipment Rentals', emoji: '🛍️', href: '/rental-equipment' },
  { id: 'personal-misc', label: 'Personal Services', emoji: '🐶', href: '/personal-misc' }
];

interface ShortcutState {
  activeShortcuts: string[]; // Store only the IDs
  shortcutModalOpen: boolean;
  activeActionModal: string | null;
  
  subnavCategories: string[]; // Store category IDs
  subnavModalOpen: boolean;
  
  toggleShortcut: (id: string) => void;
  setShortcutModalOpen: (isOpen: boolean) => void;
  openActionModal: (modalId: string) => void;
  closeActionModal: () => void;
  
  toggleSubnavCategory: (id: string) => void;
  setSubnavModalOpen: (isOpen: boolean) => void;
}

export const useShortcutStore = create<ShortcutState>()(
  persist(
    (set, get) => ({
      activeShortcuts: DEFAULT_8_SHORTCUTS, // 8 Default shortcuts out-of-the-box
      shortcutModalOpen: false,
      activeActionModal: null,
      
      subnavCategories: ['travel-transport', 'stay-accommodation', 'entertainment-events'], // Default
      subnavModalOpen: false,

      toggleShortcut: (id) => set((state) => {
        const isActive = state.activeShortcuts.includes(id);
        if (isActive) {
          return { activeShortcuts: state.activeShortcuts.filter(s => s !== id) };
        } else {
          if (state.activeShortcuts.length >= 8) {
            return {};
          }
          return { activeShortcuts: [...state.activeShortcuts, id] };
        }
      }),

      setShortcutModalOpen: (isOpen) => set({ shortcutModalOpen: isOpen }),
      openActionModal: (modalId) => set({ activeActionModal: modalId }),
      closeActionModal: () => set({ activeActionModal: null }),
      
      toggleSubnavCategory: (id) => set((state) => {
        const isActive = state.subnavCategories.includes(id);
        if (isActive) {
          return { subnavCategories: state.subnavCategories.filter(s => s !== id) };
        } else {
          if (state.subnavCategories.length >= 3) {
            return {}; // Max 3
          }
          return { subnavCategories: [...state.subnavCategories, id] };
        }
      }),
      setSubnavModalOpen: (isOpen) => set({ subnavModalOpen: isOpen }),
    }),
    {
      name: 'lumina-shortcuts', // key in local storage
      partialize: (state) => ({ 
        activeShortcuts: state.activeShortcuts,
        subnavCategories: state.subnavCategories 
      }), // persist both
    }
  )
);
