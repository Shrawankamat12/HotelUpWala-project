export function roomGuestPartyIssues(party) {
  const issues = [];
  const roomGuests = party.roomGuests;
  const rooms = party.rooms ?? (Array.isArray(roomGuests) ? roomGuests.length : 1);
  const adults = party.adults ?? (Array.isArray(roomGuests) ? undefined : 2);
  const children = party.children ?? (Array.isArray(roomGuests) ? undefined : 0);

  if (!Number.isInteger(rooms) || rooms < 1 || rooms > 2) {
    issues.push({ message: 'A stay must include 1 or 2 rooms', path: ['rooms'] });
  }

  if (Array.isArray(roomGuests)) {
    if (roomGuests.length < 1 || roomGuests.length > 2) {
      issues.push({ message: 'Room-wise guests must include 1 or 2 rooms', path: ['roomGuests'] });
    }
    if (roomGuests.length !== rooms) {
      issues.push({ message: 'The room count must match the room-wise guest details', path: ['roomGuests'] });
    }
    let totalAdults = 0;
    let totalChildren = 0;
    roomGuests.forEach((room, index) => {
      const roomAdults = room?.adults;
      const roomChildren = room?.children;
      if (!Number.isInteger(roomAdults) || roomAdults < 1 || roomAdults > 3) {
        issues.push({ message: 'Each room must have 1 to 3 adults', path: ['roomGuests', index, 'adults'] });
      }
      if (!Number.isInteger(roomChildren) || roomChildren < 0 || roomChildren > 2) {
        issues.push({ message: 'Each room must have 0 to 2 children', path: ['roomGuests', index, 'children'] });
      }
      if (Number.isInteger(roomAdults) && Number.isInteger(roomChildren) && roomAdults + roomChildren > 3) {
        issues.push({ message: 'Each room can have no more than 3 guests', path: ['roomGuests', index] });
      }
      if (Number.isInteger(roomAdults)) totalAdults += roomAdults;
      if (Number.isInteger(roomChildren)) totalChildren += roomChildren;
    });
    if (adults !== undefined && adults !== totalAdults) {
      issues.push({ message: 'The adult total must match the room-wise guest details', path: ['adults'] });
    }
    if (children !== undefined && children !== totalChildren) {
      issues.push({ message: 'The child total must match the room-wise guest details', path: ['children'] });
    }
  } else {
    const adultCount = adults ?? 2;
    const childCount = children ?? 0;
    if (!Number.isInteger(adultCount) || adultCount < rooms || adultCount > rooms * 3) {
      issues.push({ message: 'Each room must have at least 1 adult and no more than 3', path: ['adults'] });
    }
    if (!Number.isInteger(childCount) || childCount < 0 || adultCount + childCount > rooms * 3) {
      issues.push({ message: 'Each room can have no more than 3 total guests', path: ['children'] });
    }
  }
  return issues;
}

export function distributeRoomGuests({ rooms = 1, adults = 2, children = 0 }) {
  const allocation = Array.from({ length: rooms }, () => ({ adults: 1, children: 0 }));
  let remainingAdults = adults - rooms;
  for (let index = 0; remainingAdults > 0; index = (index + 1) % rooms) {
    if (allocation[index].adults < 3) {
      allocation[index].adults += 1;
      remainingAdults -= 1;
    }
  }
  let remainingChildren = children;
  for (const room of allocation) {
    const added = Math.min(3 - room.adults, remainingChildren);
    room.children += added;
    remainingChildren -= added;
  }
  return allocation;
}

export function normalizeRoomGuestParty(party) {
  if (Array.isArray(party.roomGuests)) {
    const roomGuests = party.roomGuests.map(({ adults, children }) => ({ adults, children }));
    return {
      ...party,
      roomGuests,
      rooms: roomGuests.length,
      adults: roomGuests.reduce((total, room) => total + room.adults, 0),
      children: roomGuests.reduce((total, room) => total + room.children, 0),
    };
  }
  const rooms = party.rooms ?? 1;
  const adults = party.adults ?? 2;
  const children = party.children ?? 0;
  return { ...party, rooms, adults, children, roomGuests: distributeRoomGuests({ rooms, adults, children }) };
}
