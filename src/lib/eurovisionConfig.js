// Nominations stay editable unless the setting exists and is switched off.
export const isParticipationOpen = (configs) => {
  const entry = (Array.isArray(configs) ? configs : []).find(c => c.config === 'EUROVISION_PARTICIPATION_OPEN');
  return entry ? !!entry.value : true;
};
