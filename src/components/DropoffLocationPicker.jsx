import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import {
  formatDropoffMeta,
  formatDropoffSelectionPreview,
  formatDropoffZone,
} from "../lib/dropoff.js";

function zoneFilters(locations) {
  const uniqueZones = [...new Set((locations ?? []).map((location) => location.zone).filter(Boolean))];
  return ["all", ...uniqueZones];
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
          <div className="surface-strip dropoff-selection-card">
            <div className="row-inline">
              <strong>{selectedLocation.name}</strong>
              <span className="status-pill neutral">{selectedLocation.code}</span>
            </div>
            <span className="muted">{formatDropoffMeta(selectedLocation, { includeRoomNote: false })}</span>
            <span>{formatDropoffSelectionPreview(selectedLocation, roomNote)}</span>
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
                visibleLocations.map((location) => (
                  <button
                    key={location.id}
                    type="button"
                    className={location.id === selectedLocationId ? "vendor-chip active location-option" : "vendor-chip location-option"}
                    onClick={() => {
                      onLocationChange(location.id);
                      setIsOpen(false);
                    }}
                  >
                    <div className="location-option-copy">
                      <strong>{location.name}</strong>
                      <span>{formatDropoffMeta(location, { includeRoomNote: false })}</span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
