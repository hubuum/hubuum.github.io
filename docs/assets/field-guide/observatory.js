// Fictional snapshots. The guide and dispatches use today's relationships.
export const dates = ['Last year', '6 months ago', 'Today'];

export function inventory(period = dates.length - 1) {
  const site = { name: period === 0 ? 'South Ridge' : 'North Ridge', source: 'Site directory' };
  const team = {
    name: period < 2 ? 'Engineering' : 'Field Ops',
    channel: period < 2 ? '#engineering' : '#field-ops',
    source: 'Staff directory',
  };
  const manager = {
    name: 'Ingrid Moen', kind: 'Person', source: 'Staff directory', validation: 'Free-form JSON',
    email: 'ingrid@example.org', role: ['Buyer', 'Senior buyer', 'Contract manager'][period],
    group: 'Procurement', channel: '#procurement',
  };
  const contract = {
    name: 'Northstar Care', kind: 'Contract', source: 'Hubuum', validation: 'JSON Schema',
    number: 'NC-814', support: period === 0 ? 'Workshop repairs' : 'On-site repairs',
    manager: period < 2
      ? { name: 'Olav Strand', email: 'olav@example.org', source: 'Staff directory' }
      : manager,
  };
  const antenna = {
    name: 'Antenna 07', kind: 'Equipment', source: 'Equipment register', validation: 'JSON Schema',
    site, team, contract,
  };
  return { antenna, contract, manager };
}

const { antenna, contract, manager } = inventory();
const { team, site } = antenna;

// After the subject, alternate prose and links to other subjects.
export const subjects = {
  antenna: [antenna.name, ' is covered by ', 'contract', ' and maintained by ', 'team'],
  contract: [contract.name, ' covers ', 'antenna', ' and is managed by ', 'manager'],
  manager: [manager.name, ' manages ', 'contract', ' and works in ', 'group'],
  group: [manager.group, ' includes ', 'manager', ' and buys services for ', 'team'],
  team: [team.name, ' maintains ', 'antenna', ' at ', 'site'],
  site: [site.name, ' is home to ', 'antenna', ' and the ', 'team', ' team'],
};

export function cardAt(index, period) {
  const { antenna, contract, manager } = inventory(period);
  const [record, fields] = [
    [antenna, { Site: antenna.site.name, 'Maintained by': antenna.team.name }],
    [contract, { Coverage: contract.support, 'Managed by': contract.manager.name }],
    [manager, { Role: manager.role, 'Manages': contract.manager === manager ? contract.name : 'No contracts' }],
  ][index];
  return {
    name: record.name, kind: record.kind,
    fields: { Source: record.source, Validation: record.validation, ...fields },
  };
}

// Follow the relationships of the triggering object to fill a local example.
export function repairDispatch(equipment) {
  const agreement = equipment.contract;
  const contact = agreement.manager;
  const service = agreement.support === 'On-site repairs' ? 'an on-site repair' : 'a workshop repair';
  return {
    title: 'Repair requested', to: equipment.team.channel,
    message: `Ask ${contact.name} at ${contact.email} to approve ${service} for ${equipment.name} under contract ${agreement.number}.`,
    sources: {
      [equipment.source]: equipment.name, [agreement.source]: agreement.number, [contact.source]: contact.name,
    },
  };
}

export const dispatches = [
  repairDispatch(antenna),
  {
    title: 'Contract renewed', to: manager.channel,
    message: `${contract.name} now covers ${antenna.name} through 30 June. Send the signed copy of ${contract.number} to ${contract.manager.name} for filing.`,
    sources: { [contract.source]: contract.number, [antenna.source]: antenna.name, [manager.source]: manager.name },
  },
  {
    title: 'Inspection scheduled', to: '#site-access',
    message: `Arrange access to ${site.name} for ${team.name} on 12 May. The team will inspect ${antenna.name} before the morning shift.`,
    sources: { [site.source]: site.name, [team.source]: team.name, [antenna.source]: antenna.name },
  },
];
