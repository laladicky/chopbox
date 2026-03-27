import { useMemo, useState } from "react";
import { CheckCircle2, MapPin, Search } from "lucide-react";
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
      <div className="dropoff-picker-stack">
        {selectedLocation ? (
          <div className="dropoff-selected-card">
            <div className="dropoff-selected-icon">
              <CheckCircle2 size={16} strokeWidth={2} />
            </div>
            <div className="dropoff-selected-copy">
              <strong>{selectedLocation.name}</strong>
              {selectedLocation.zone ? (
                <span className="dropoff-selected-zone">{formatDropoffZone(selectedLocation.zone)}</span>
              ) : null}
              {roomNote.trim() ? (
                <span className="dropoff-selected-note">{roomNote.trim()}</span>
              ) : null}
            </div>
            <button
              type="button"
              className="ghost compact-button dropoff-change-btn"
              onClick={() => setIsOpen(true)}
              disabled={actionPending}
            >
              Change
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="dropoff-choose-btn"
            onClick={() => setIsOpen(true)}
            disabled={actionPending}
          >
            <MapPin size={16} strokeWidth={1.9} />
            Choose your drop-off point
          </button>
        )}

        <label className="dropoff-note-label">
          <span>Room or landmark note</span>
          <input
            type="text"
            value={roomNote}
            onChange={(event) => onRoomNoteChange(event.target.value.slice(0, 120))}
            placeholder="e.g. Room B12, near the main gate, beside kiosk"
            disabled={actionPending}
          />
        </label>
      </div>

      {isOpen ? (
        <div className="modal-overlay" onClick={() => setIsOpen(false)}>
          <div className="confirm-modal location-picker-modal" onClick={(event) => event.stopPropagation()}>
            <div className="location-picker-header">
              <div>
                <h3>Where should we bring it?</h3>
                <p className="muted">Pick a campus drop-off point below.</p>
              </div>
              <button type="button" className="secondary compact-button" onClick={() => setIsOpen(false)}>
                Close
              </button>
            </div>

            <div className="search-shell">
              <Search size={16} strokeWidth={1.8} className="search-icon" />
              <input
                type="search"
                placeholder="Search by name, code, or zone"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
              />
            </div>

            {filters.length > 2 ? (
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
            ) : null}

            <div className="compact-list location-picker-results">
              {visibleLocations.length === 0 ? (
                <div className="empty-state compact">
                  <strong>No matching drop-off points</strong>
                  <p>Try a different search or zone filter.</p>
                </div>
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
                        const isSelected = location.id === selectedLocationId;

                        return (
                          <button
                            key={location.id}
                            type="button"
                            className={isSelected ? "location-option location-option-selected" : "location-option"}
                            onClick={() => {
                              onLocationChange(location.id);
                              setIsOpen(false);
                            }}
                          >
                            <div className="location-option-left">
                              <div className={isSelected ? "location-option-dot location-option-dot-active" : "location-option-dot"} />
                            </div>
                            <div className="location-option-copy">
                              <div className="location-option-topline">
                                <strong>{location.name}</strong>
                                {location.zone ? (
                                  <span className="location-option-zone">{formatDropoffZone(location.zone)}</span>
                                ) : null}
                              </div>
                              {locationMeta ? <span className="location-option-meta">{locationMeta}</span> : null}
                            </div>
                            {isSelected ? (
                              <div className="location-option-check">
                                <CheckCircle2 size={15} strokeWidth={2} />
                              </div>
                            ) : null}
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
