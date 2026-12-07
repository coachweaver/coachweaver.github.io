import { Sheet } from '../components/Sheet'
import { MAP_APPS, mapUrl, type Place } from './maps'

// Open Maps asks which app, then hands it the gym's address.
export function MapsSheet({ place, onClose }: { place: Place | null; onClose: () => void }) {
  return (
    <Sheet
      open={!!place}
      title={place ? `Directions to ${place.label}` : 'Directions'}
      onClose={onClose}
      footer={
        <button className="button secondary" onClick={onClose}>
          Cancel
        </button>
      }
    >
      {place && (
        <>
          <p className="sheet-note">
            {place.exact ? place.query : `No address saved for ${place.label} yet, so this searches for “${place.query}”. A sponsor can add it in Settings.`}
          </p>
          <div className="map-apps">
            {MAP_APPS.map((m) => (
              <a key={m.app} className="button secondary" href={mapUrl(m.app, place.query)} target="_blank" rel="noreferrer" onClick={onClose}>
                Open in {m.name}
              </a>
            ))}
          </div>
        </>
      )}
    </Sheet>
  )
}
