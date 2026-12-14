/**
 * Créneaux de 30 min entre timeStart (inclus) et timeEnd (exclu), au format HH:MM.
 * Comportement historique conservé : au passage de l'heure les minutes repartent
 * à 0 (09:45 -> 10:00), les créneaux déjà en base en dépendent.
 */
export function generateTimeSlots(timeStart: string, timeEnd: string): string[] {
  const slots: string[] = [];
  const [startHour, startMin] = timeStart.split(':').map(Number);
  const [endHour, endMin] = timeEnd.split(':').map(Number);

  if (startHour === undefined || startMin === undefined ||
      endHour === undefined || endMin === undefined) {
    return slots;
  }

  let currentHour = startHour;
  let currentMin = startMin;

  while (
    currentHour < endHour ||
    (currentHour === endHour && currentMin < endMin)
  ) {
    slots.push(
      `${String(currentHour).padStart(2, '0')}:${String(currentMin).padStart(2, '0')}`
    );

    currentMin += 30;
    if (currentMin >= 60) {
      currentMin = 0;
      currentHour++;
    }
  }

  return slots;
}
