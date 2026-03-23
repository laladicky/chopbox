const ZONE_LABELS = {
  old_site: "Old Site",
  new_site: "New Site",
  amamoma: "Amamoma",
  ayensu: "Ayensu",
  kwaprow: "Kwaprow",
  school_bus_road: "School Bus Road",
  abura: "Abura",
};

export function formatDropoffZone(zone) {
  return ZONE_LABELS[zone] ?? "Campus";
}

export function formatDropoffTitle(record) {
  return record?.dropoff_location_name || record?.name || record?.delivery_location || null;
}

export function formatDropoffDisplayAddress(record) {
  return record?.dropoff_display_address || record?.delivery_location || null;
}

export function formatDropoffMeta(record, options = {}) {
  const includeRoomNote = options.includeRoomNote ?? true;
  const parts = [];
  const code = record?.dropoff_location_code || record?.code;
  const zone = record?.dropoff_zone || record?.zone;
  const roomNote = includeRoomNote ? record?.dropoff_room_note : null;

  if (code) {
    parts.push(code);
  }

  if (zone) {
    parts.push(formatDropoffZone(zone));
  }

  if (roomNote) {
    parts.push(roomNote);
  }

  return parts.join(" | ");
}

export function formatDropoffSelectionPreview(location, roomNote) {
  if (!location) return "";

  const parts = [location.name, formatDropoffZone(location.zone)];
  const note = String(roomNote ?? "").trim();
  const base = parts.filter(Boolean).join(", ");

  return note ? `${base} - ${note}` : base;
}
