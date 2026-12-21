import { createRootRoute, createRoute, createRouter, redirect } from '@tanstack/react-router'
import App from './App'
import FlightsRoutePage from '@/pages/flight-selection/FlightsRoutePage'
import TripSearchPage from '@/pages/trip-search/TripSearchPage'
import HotelSelectionPage from '@/pages/hotel-selection/HotelSelectionPage'
import HotelRoomsRoutePage from '@/pages/hotel-selection/HotelRoomsRoutePage'
import InsurancePage from '@/pages/insurance/InsurancePage'
import TransferPage from '@/pages/transfer/TransferPage'
import PassengerDetailsPage from '@/pages/passenger-details/PassengerDetailsPage'
import TripReviewPage from '@/pages/trip-review/TripReviewPage'
import BookingProgressPage from '@/pages/booking-progress/BookingProgressPage'
import BookingSuccessPage from '@/pages/booking-success/BookingSuccessPage'
import BookingCancelledPage from '@/pages/booking-cancelled/BookingCancelledPage'
import MyTripsPage from '@/pages/my-trips/MyTripsPage'
import PrivacyPage from '@/pages/privacy/PrivacyPage'
import ErrorPage from '@/pages/error/ErrorPage'
import { readTransferTrip } from '@/pages/transfer/transferTrip'
import {
  routeSearchToTripSearch,
  saveTripSearchToSession,
  validateFlightsRouteSearch,
} from '@/features/trip-search/tripSearchParams'
import { readDraft, restoreDraft } from '@/pages/my-trips/tripDraft'
import {
  getRoomCapacity,
  getTripPassengerCount,
  readRoomSelection,
  resolveSelectedRooms,
} from '@/pages/hotel-selection/roomSelection'

const rootRoute = createRootRoute({
  beforeLoad: () => {
    try {
      if (!sessionStorage.getItem('trip-search')) {
        const draft = readDraft()
        if (draft) restoreDraft(draft)
      }
    } catch {
      // Ignore storage restrictions.
    }
  },
  component: App,
  notFoundComponent: () => <ErrorPage kind="notFound" />,
  errorComponent: () => <ErrorPage kind="error" />,
})

const searchRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: TripSearchPage,
})

const flightsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/flights',
  validateSearch: validateFlightsRouteSearch,
  beforeLoad: ({ search }) => {
    const tripSearch = routeSearchToTripSearch(search)
    if (!tripSearch) return
    try {
      const nextSerialized = JSON.stringify(tripSearch)
      if (sessionStorage.getItem('trip-search') !== nextSerialized) {
        saveTripSearchToSession(tripSearch)
      }
    } catch {
      // Ignore storage restrictions.
    }
  },
  component: FlightsRoutePage,
})

const hotelsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/hotels',
  component: HotelSelectionPage,
})
const hotelRoomsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/hotels/$hotelId/rooms',
  component: HotelRoomsRoutePage,
})
const insuranceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/insurance',
  component: InsurancePage,
  beforeLoad: () => {
    const selection = readRoomSelection()
    if (selection && getRoomCapacity(resolveSelectedRooms(selection)) < getTripPassengerCount())
      throw redirect({ to: '/hotels/$hotelId/rooms', params: { hotelId: selection.hotelId } })
  },
})
const orderSearchSchema = (search: Record<string, unknown>): { orderId?: string } => ({
  orderId: typeof search.orderId === 'string' && search.orderId ? search.orderId : undefined,
})

const routeTree = rootRoute.addChildren([
  searchRoute,
  flightsRoute,
  hotelsRoute,
  hotelRoomsRoute,
  insuranceRoute,
  createRoute({ getParentRoute: () => rootRoute, path: '/trips', component: MyTripsPage }),
  createRoute({ getParentRoute: () => rootRoute, path: '/privacy', component: PrivacyPage }),
  createRoute({ getParentRoute: () => rootRoute, path: '/review', component: TripReviewPage }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: '/booking/cancelled',
    validateSearch: orderSearchSchema,
    component: BookingCancelledPage,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: '/booking/success',
    validateSearch: orderSearchSchema,
    component: BookingSuccessPage,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: '/booking',
    validateSearch: orderSearchSchema,
    component: BookingProgressPage,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: '/passengers',
    component: PassengerDetailsPage,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: '/transfer',
    component: TransferPage,
    beforeLoad: () => {
      const trip = readTransferTrip()
      if (!trip.hotel || !trip.rooms.length) throw redirect({ to: '/insurance' })
      if (getRoomCapacity(trip.rooms) < getTripPassengerCount())
        throw redirect({ to: '/hotels/$hotelId/rooms', params: { hotelId: trip.hotel.id } })
    },
  }),
])

export const router = createRouter({
  routeTree,
  defaultErrorComponent: () => <ErrorPage kind="error" />,
  defaultPreload: 'intent',
  scrollRestoration: true,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
