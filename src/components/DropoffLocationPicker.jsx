import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import {
  formatDropoffMeta,
  formatDropoffZone,
} from "../lib/dropoff.js";

function zoneFilters(locations) {
  const uniqueZones = [...new Set((locations ?? []).map((location) => location.zone).filter(Boolean))];
  return ["all", ...uniqueZones];
}

function groupLocationsByZone(locations) {
  const groups = new Map();

  for (const location of locations ?? []) {
    const zone = location.zone || "campus";
    if (!groups.has(zone)) {
      groups.set(zone, []);
    }
    groups.get(zone).push(location);
  }

  return [...groups.entries()];
}

export default function DropoffLocationPicker({
  locations,
  selectedLocationId,
  roomNote,
  onLocationChange,
  onRoomNoteChange,
  actionPending,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [zoneFilter, setZoneFilter] = useState("all");
  const selectedLocation = useMemo(
    () => (locations ?? []).find((location) => location.id === selectedLocationId) ?? null,
    [locations, selectedLocationId],
  );
  const filters = useMemo(() => zoneFilters(locations), [locations]);
  const visibleLocations = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    return (locations ?? []).filter((location) => {
      const matchesZone = zoneFilter === "all" || location.zone === zoneFilter;
      if (!matchesZone) return false;
      if (!search) return true;
      return String(location.search_text ?? "").toLowerCase().includes(search);
    });
  }, [locations, searchTerm, zoneFilter]);
  const groupedLocations = useMemo(
    () => groupLocationsByZone(visibleLocations),
    [visibleLocations],
  );

  return (
    <>
      <div className="stack">
        <button
          type="button"
          className="secondary cta-wide"
          onClick={() => setIsOpen(true)}
          disabled={actionPending}
        >
          {selectedLocation ? "Change drop-off point" : "Choose drop-off point"}
        </button>

        {selectedLocation ? (
          <div className="surface-strip dropoff-selection-card is-selected">
            <strong>{selectedLocation.name}</strong>
            {selectedLocation.zone ? <span className="muted">{formatDropoffZone(selectedLocation.zone)}</span> : null}
            {roomNote.trim() ? <span>{roomNote.trim()}</span> : null}
          </div>
        ) : (
          <p className="muted">Choose a predefined campus drop-off point for this order.</p>
        )}

        <label>
          <span>Room / landmark note</span>
          <input
            type="text"
            value={roomNote}
            onChange={(event) => onRoomNoteChange(event.target.value.slice(0, 120))}
            placeholder="Room B12, near gate, beside kiosk"
            disabled={actionPending}
          />
        </label>
      </div>

      {isOpen ? (
        <div className="modal-overlay" onClick={() => setIsOpen(false)}>
          <div className="confirm-modal location-picker-modal" onClick={(event) => event.stopPropagation()}>
            <div className="section-title-row">
              <div>
                <h3>Choose drop-off point</h3>
                <p className="muted">Search by name, code, or zone.</p>
              </div>
              <button type="button" className="secondary compact-button" onClick={() => setIsOpen(false)}>
                Close
              </button>
            </div>

            <div className="search-shell">
              <Search size={16} strokeWidth={1.8} className="search-icon" />
              <input
                type="search"
                placeholder="Search drop-off points"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
              />
            </div>

            <div className="filter-row">
              {filters.map((filter) => (
                <button
                  key={filter}
                  type="button"
                  className={zoneFilter === filter ? "filter-chip active" : "filter-chip"}
                  onClick={() => setZoneFilter(filter)}
                >
                  {filter === "all" ? "All zones" : formatDropoffZone(filter)}
                </button>
              ))}
            </div>

            <div className="compact-list location-picker-results">
              {visibleLocations.length === 0 ? (
                <p className="muted">No matching drop-off points.</p>
              ) : (
                groupedLocations.map(([zone, zoneLocations]) => (
                  <div className="location-group" key={zone}>
                    {groupedLocations.length > 1 ? (
                      <p className="location-group-label">{formatDropoffZone(zone)}</p>
                    ) : null}
                    <div className="location-group-list">
                      {zoneLocations.map((location) => {
                        const locationMeta = formatDropoffMeta(location, {
                          includeZone: false,
                          includeRoomNote: false,
                        });

                        return (
                          <button
                            key={location.id}
                            type="button"
                            className={location.id === selectedLocationId ? "vendor-chip location-option selected" : "vendor-chip location-option"}
                            onClick={() => {
                              onLocationChange(location.id);
                              setIsOpen(false);
                            }}
                          >
                            <div className="location-option-copy">
                              <div className="location-option-topline">
                                <strong>{location.name}</strong>
                                {location.zone ? (
                                  <span className="location-option-zone">{formatDropoffZone(location.zone)}</span>
                                ) : null}
                              </div>
                              {locationMeta ? <span className="location-option-meta">{locationMeta}</span> : null}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
