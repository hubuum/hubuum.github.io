// Fictional snapshots shared by the explorer, dispatches and simulator.
export const dates = ['Last year', '6 months ago', 'Today'];

const groups = {
  field: { name: 'Field Ops', channel: '#field-ops', base: 'north' },
  engineering: { name: 'Engineering', channel: '#engineering', base: 'south' },
  procurement: { name: 'Procurement', channel: '#procurement' },
};
const sites = {
  north: { name: 'North Ridge', resident: 'field' },
  south: { name: 'South Ridge', resident: 'engineering' },
};

export function inventory(period = dates.length - 1) {
  const today = period === dates.length - 1;
  const manager = {
    id: 'ingrid', name: 'Ingrid Moen', kind: 'Person', source: 'Staff directory', validation: 'Free-form JSON',
    email: 'ingrid@example.org', role: ['Buyer', 'Senior buyer', 'Contract manager'][period],
    group: groups.procurement.name, channel: groups.procurement.channel,
  };
  const olav = {
    ...manager, id: 'olav', name: 'Olav Strand', email: 'olav@example.org', role: 'Contract manager',
  };
  const contract = {
    id: 'contract', name: 'Northstar Care', kind: 'Contract', source: 'Hubuum', validation: 'JSON Schema',
    number: 'NC-814', support: period === 0 ? 'Workshop repairs' : 'On-site repairs',
    manager: today ? manager : olav, equipment: ['antenna', 'antenna12'],
  };
  const insurance = {
    id: 'insurance', name: 'Fjord Mutual', kind: 'Contract', source: 'Hubuum', validation: 'JSON Schema',
    number: 'FM-216', support: 'Equipment insurance', manager: olav, equipment: ['antenna'],
  };
  const agreements = [contract, insurance];
  function dish(id, name, site, team) {
    return {
      id, name, kind: 'Equipment', source: 'Equipment register', validation: 'JSON Schema',
      site: { id: site, ...sites[site], source: 'Site directory' },
      team: { id: team, ...groups[team], source: 'Staff directory' },
      contracts: agreements.filter(agreement => agreement.equipment.includes(id)),
    };
  }
  const antenna = dish('antenna', 'Antenna 07', period === 0 ? 'south' : 'north', today ? 'field' : 'engineering');
  const antenna12 = dish('antenna12', 'Antenna 12', 'south', 'engineering');
  return { antenna, antenna12, contract, agreements, manager, olav };
}

// Stable IDs keep the selected object in view even when its links change.
export function guideAt(period = dates.length - 1) {
  const { antenna, antenna12, contract, agreements, manager, olav } = inventory(period);
  const { team, site } = antenna;
  const present = period === dates.length - 1;
  const is = present ? 'is' : 'was';
  const owner = contract.manager.id;
  const dishes = [antenna, antenna12];
  const records = {};
  function link(id) { return { id }; }
  function names(ids) {
    return ids.flatMap((id, index) => index ? [' and ', link(id)] : [link(id)]);
  }
  function add(id, record, details, sentence, data) {
    const { name, kind, source, validation } = record;
    const fields = { Source: source, Validation: validation, ...details };
    records[id] = { id: Object.keys(records).length + 1, name, kind, fields, sentence, data, links: [] };
  }

  // Two contracts can lead to the same person or antenna. Show each result once.
  for (const dish of dishes) {
    add(dish.id, dish, { Site: dish.site.name, 'Maintained by': dish.team.name },
      [` ${is} maintained by `, link(dish.team.id), ' at ', link(dish.site.id), ', with cover from ',
        ...names(dish.contracts.map(agreement => agreement.id))], { status: 'In service', asset: dish.name });
    records[dish.id].query = {
      label: 'Managers via contracts',
      ids: [...new Set(dish.contracts.map(agreement => agreement.manager.id))],
    };
  }
  for (const agreement of agreements) {
    const coverage = agreement === contract
      ? `${present ? 'covers' : 'covered'} ${agreement.support.toLowerCase()} for`
      : present ? 'insures' : 'insured';
    add(agreement.id, agreement, { Coverage: agreement.support, 'Managed by': agreement.manager.name },
      [', managed by ', link(agreement.manager.id), `, ${coverage} `, ...names(agreement.equipment)],
      { status: 'Active', number: agreement.number, coverage: agreement.support });
  }

  for (const person of [manager, olav]) {
    const contracts = agreements.filter(agreement => agreement.manager.id === person.id);
    const managed = contracts.map(agreement => agreement.name).join(', ') || 'No contracts';
    add(person.id, person, { Role: person.role, [present ? 'Manages' : 'Managed']: managed },
      contracts.length
        ? [` ${present ? 'manages' : 'managed'} `, ...names(contracts.map(agreement => agreement.id)), ' for ', link('procurement')]
        : [` ${is} a ${person.role.toLowerCase()} in `, link('procurement'), ' alongside ', link(owner)],
      { role: person.role, email: person.email });
    records[person.id].query = {
      label: 'Antennas via contracts',
      ids: [...new Set(contracts.flatMap(agreement => agreement.equipment))],
    };
  }

  for (const [id, group] of Object.entries(groups)) {
    const record = { ...group, kind: 'Group', source: 'Staff directory', validation: 'Free-form JSON' };
    if (id === 'procurement') {
      add(id, record, { Channel: group.channel, 'Repair contract manager': contract.manager.name },
        [` ${present ? 'oversees' : 'oversaw'} `, link('contract'), ' and ', link('insurance')],
        { coverage: 'Weekdays', channel: group.channel });
    } else {
      const maintained = dishes.filter(dish => dish.team.id === id).map(dish => dish.id);
      add(id, record, { 'Based at': sites[group.base].name, Channel: group.channel },
        maintained.length
          ? [` ${is} based at `, link(group.base), ` and ${present ? 'maintains' : 'maintained'} `, ...names(maintained)]
          : [` ${is} based at `, link(group.base), ' while ', link(team.id), ' maintained ', link('antenna')],
        { coverage: 'Weekdays', channel: group.channel });
    }
  }
  for (const [id, location] of Object.entries(sites)) {
    const record = { ...location, kind: 'Site', source: 'Site directory', validation: 'JSON Schema' };
    const local = dishes.filter(dish => dish.site.id === id).map(dish => dish.id);
    add(id, record, { 'Resident team': groups[location.resident].name, 'Antenna 07': id === site.id ? 'On site' : site.name },
      local.length
        ? [` ${is} the base for `, link(location.resident), ' and home to ', ...names(local)]
        : [` ${is} home to `, link(location.resident), ' while ', link('antenna'), ` ${is} at `, link(site.id)],
      { access: 'Open', site: location.name });
  }

  // Keep direct edges separate from the indirect results shown in the sentence and card.
  function connect(a, b) {
    records[a].links.push(b);
    records[b].links.push(a);
  }
  for (const dish of dishes) {
    connect(dish.id, dish.site.id);
    connect(dish.id, dish.team.id);
    for (const agreement of dish.contracts) connect(dish.id, agreement.id);
  }
  for (const agreement of agreements) {
    connect(agreement.id, agreement.manager.id);
    connect(agreement.id, 'procurement');
  }
  for (const person of [manager, olav]) connect(person.id, 'procurement');
  for (const [id, location] of Object.entries(sites)) connect(id, location.resident);
  return { records, shortcuts: ['antenna', 'contract', owner, team.id, site.id] };
}

// Follow the relationships of the triggering object to fill a local example.
export function repairDispatch(equipment) {
  const agreement = equipment.contracts.find(item => item.id === 'contract');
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

export function dispatchesAt(period, equipment = 'antenna') {
  const { [equipment]: antenna, contract } = inventory(period);
  const { team, site } = antenna;
  const { manager } = contract;
  return [
    repairDispatch(antenna),
    {
      title: 'Contract renewed', to: manager.channel,
      message: `${contract.name} now covers ${antenna.name} through 30 June. Send the signed copy of ${contract.number} to ${manager.name} for filing.`,
      sources: { [contract.source]: contract.number, [antenna.source]: antenna.name, [manager.source]: manager.name },
    },
    {
      title: 'Inspection scheduled', to: team.channel,
      message: `Arrange access to ${site.name} for ${team.name} on 12 May. The team will inspect ${antenna.name} before the morning shift.`,
      sources: { [site.source]: site.name, [team.source]: team.name, [antenna.source]: antenna.name },
    },
  ];
}

export const dispatches = dispatchesAt();

// Renewal starts at the contract. Inspection is the second equipment example.
export function dispatchParams(period, equipment, eventIndex) {
  const params = new URLSearchParams({ object: eventIndex === 1 ? 'contract' : equipment, period });
  if (eventIndex === 2) params.set('example', '1');
  return params;
}
