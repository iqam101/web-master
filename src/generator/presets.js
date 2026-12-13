'use strict';
// Industry presets for the template (no-AI) generator.
// Copy is deliberately generic: no invented facts, years, awards or reviews.

const PRESETS = {
  dental: {
    match: /dent|orthodon|implant|smile|oral|endodon|periodon/i,
    label: 'Dental practice',
    palette: { ink: '#0f2a3a', brand: '#0e7c86', brandDark: '#0a5a62', accent: '#f2b94b', soft: '#eef7f8' },
    fonts: { head: 'Fraunces', body: 'Inter' },
    hero: 'Gentle, modern dental care for <em>the whole family</em>.',
    sub: 'Check-ups, hygiene, cosmetic and restorative dentistry in a calm, friendly practice. New patients are always welcome.',
    cta: 'Book an appointment',
    chips: ['New patients welcome', 'Clear treatment plans', 'Nervous patients cared for'],
    steps: [['Book a visit', 'Call or message us to arrange a time that suits you.'], ['A careful examination', 'We look, listen and explain what we find in plain language.'], ['A clear plan', 'You know your options and the costs before any treatment.']],
    services: [
      ['Check-ups & hygiene', 'Routine examinations and professional cleaning to keep teeth and gums healthy.', 'shield'],
      ['Teeth whitening', 'Professionally supervised whitening for a brighter, natural-looking smile.', 'sparkle'],
      ['Dental implants', 'A fixed, long-term replacement for missing teeth that looks and feels natural.', 'check'],
      ['Clear aligners & braces', 'Discreet options for straightening teeth for teens and adults.', 'star'],
      ['Crowns, bridges & veneers', 'Restore damaged teeth or reshape your smile with custom-made restorations.', 'wrench'],
      ['Emergency dentistry', 'Toothache, a broken tooth or a lost filling? Call us and we will fit you in as soon as we can.', 'clock'],
    ],
    why: [
      ['A calm first visit', 'We take time to listen, explain what we find and answer every question.'],
      ['Options, not pressure', 'You get a written plan with choices and costs before any treatment starts.'],
      ['Care for anxious patients', 'Tell us if you are nervous. We go at your pace.'],
      ['Family friendly', 'Appointments for children, parents and grandparents under one roof.'],
    ],
    faqs: [
      ['Are you taking new patients?', 'Yes. Call or send a message and we will arrange a convenient first appointment.'],
      ['How often should I have a check-up?', 'It depends on your oral health. Your dentist will recommend an interval that suits you, commonly every six to twelve months.'],
      ['What should I do in a dental emergency?', 'Call the practice as early in the day as you can. Describe the problem and we will advise you and arrange to see you.'],
      ['Do you treat nervous patients?', 'Yes. Let us know when you book so we can allow extra time and talk through what will help.'],
    ],
    posts: [
      { slug: 'how-to-look-after-your-teeth-between-visits', title: 'How to look after your teeth between visits', intro: 'Good habits at home do most of the work of keeping your mouth healthy. These are the basics worth getting right.',
        sections: [['Brush twice a day, properly', 'Use a fluoride toothpaste and brush for two minutes, last thing at night and one other time. Spit, do not rinse, so the fluoride stays on your teeth.'], ['Clean between your teeth', 'Interdental brushes or floss reach the places a toothbrush misses. Once a day is enough to make a real difference to gum health.'], ['Watch how often you have sugar', 'It is the number of sugary snacks and drinks across the day that causes most decay. Keeping them to mealtimes gives teeth time to recover.']] },
      { slug: 'what-to-expect-at-your-first-appointment', title: 'What to expect at your first appointment', intro: 'A first visit is mostly a conversation and a careful look. Here is how it usually goes.',
        sections: [['A chat about you', 'We ask about your medical history, any worries and what you would like from your dental care.'], ['A thorough examination', 'The dentist checks your teeth, gums and soft tissues, and may take X-rays if they are needed.'], ['A clear plan', 'You leave knowing what we found, what your options are and what each would cost.']] },
    ],
    images: { hero: 'dentist patient dental clinic', about: 'dental chair', feature: 'dentist examining teeth' },
  },

  tree: {
    match: /tree|arbor|arbori|stump|hedge|forestry/i,
    label: 'Tree surgeon',
    palette: { ink: '#102a1c', brand: '#1f6b43', brandDark: '#163a27', accent: '#e9a23b', soft: '#eef5ef' },
    fonts: { head: 'Fraunces', body: 'Inter' },
    hero: 'Tree work done <em>safely, tidily</em> and at a fair price.',
    sub: 'Felling, pruning, hedge cutting and stump removal for homes and businesses. Call for a free, no-obligation quote.',
    cta: 'Get a free quote',
    chips: ['Free quotes', 'All waste cleared away', 'Emergency call-outs'],
    services: [
      ['Tree felling & removal', 'Careful dismantling and removal of trees of all sizes, including in tight gardens.', 'leaf'],
      ['Crown reduction & pruning', 'Reduce, thin or lift the crown to let in light and keep the tree healthy.', 'sparkle'],
      ['Hedge trimming', 'Regular trims and hard reductions for hedges of every height.', 'check'],
      ['Stump grinding', 'Stumps ground out below ground level so you can replant or re-turf.', 'wrench'],
      ['Emergency tree work', 'Storm damage or a fallen tree made safe and cleared quickly.', 'clock'],
      ['Site clearance', 'Overgrown gardens and plots cleared and left ready to use.', 'shield'],
    ],
    why: [
      ['A straight quote', 'We look at the job, explain what is needed and give you a clear price up front.'],
      ['Careful on your property', 'Fences, sheds, lawns and neighbouring gardens are protected while we work.'],
      ['Left clean', 'Branches, logs and sawdust are cleared before we leave.'],
      ['The right kit', 'Proper climbing and rigging equipment for awkward and large trees.'],
    ],
    faqs: [
      ['Do you give free quotes?', 'Yes. We visit, look at the tree and give you a no-obligation price.'],
      ['Do I need permission to cut a tree?', 'Some trees are protected by a preservation order or sit in a conservation area. We can help you check before any work starts.'],
      ['Do you take the waste away?', 'Yes, unless you would like to keep the logs or woodchip.'],
      ['When is the best time to prune?', 'It depends on the species. Many trees are best pruned while dormant, but we will advise for yours.'],
    ],
    posts: [
      { slug: 'signs-a-tree-may-be-unsafe', title: 'Signs a tree may be unsafe', intro: 'Most trees are perfectly safe, but a few warning signs are worth acting on.',
        sections: [['Dead or hanging branches', 'Large dead limbs can fall without warning, especially in wind. They should be removed by a professional.'], ['Cracks, cavities and fungi', 'Splits in the trunk, hollows or bracket fungi at the base can point to decay inside the tree.'], ['A new lean or lifting soil', 'If a tree has started to lean, or the ground is heaving on one side, keep clear and get it inspected promptly.']] },
      { slug: 'stump-grinding-or-stump-removal', title: 'Stump grinding or stump removal?', intro: 'Once a tree is down, the stump is the last decision. Here is how the two options compare.',
        sections: [['Grinding', 'A grinder chews the stump down below ground level. It is quick, tidy and suits most gardens.'], ['Full removal', 'Digging out the stump and main roots leaves the ground completely clear but is far more disruptive.'], ['Which should you choose?', 'For lawns and planting, grinding is usually enough. Removal is mainly needed before building work.']] },
    ],
    images: { hero: 'arborist tree climbing chainsaw', about: 'tree surgeon pruning', feature: 'hedge trimming garden' },
  },

  pest: {
    match: /pest|extermin|termite|rodent|vermin|bed ?bug/i,
    label: 'Pest control',
    palette: { ink: '#14202b', brand: '#1d5fa8', brandDark: '#143f72', accent: '#f0b429', soft: '#eef3f9' },
    fonts: { head: 'Sora', body: 'Inter' },
    hero: 'Pest problems solved, <em>properly</em>.',
    sub: 'Fast, discreet treatment for homes and businesses, with clear advice on keeping pests from coming back.',
    cta: 'Request an inspection',
    chips: ['Homes & businesses', 'Discreet service', 'Prevention advice included'],
    services: [
      ['Rodent control', 'Mice and rats traced to their entry points, treated and proofed against.', 'shield'],
      ['Bed bug treatment', 'Thorough treatment plans that deal with every stage of the life cycle.', 'check'],
      ['Ants & cockroaches', 'Targeted baiting and treatment for kitchens, flats and commercial premises.', 'sparkle'],
      ['Wasps & stinging insects', 'Nests treated and made safe around your home or workplace.', 'clock'],
      ['Commercial pest management', 'Scheduled visits and records for restaurants, shops and offices.', 'star'],
      ['Proofing & prevention', 'Gaps sealed and risks reduced so the problem does not return.', 'wrench'],
    ],
    why: [
      ['Find the cause', 'We look for how pests are getting in, not just where you have seen them.'],
      ['Clear plan and price', 'You know what we will do and what it costs before we start.'],
      ['Family and pet aware', 'We explain every product used and any precautions to take.'],
      ['Follow-up', 'We check the treatment has worked and advise on prevention.'],
    ],
    faqs: [
      ['How quickly can you come out?', 'Call us with the details and we will arrange the earliest available visit.'],
      ['Are treatments safe for children and pets?', 'We choose methods to suit your household and tell you exactly what precautions are needed.'],
      ['Will one visit be enough?', 'Some pests need a follow-up. We will tell you what to expect at the first visit.'],
      ['Do you work with businesses?', 'Yes. We offer one-off treatments and regular service visits.'],
    ],
    posts: [
      { slug: 'signs-you-have-mice', title: 'Five signs you have mice', intro: 'Mice are good at staying out of sight. These are the clues people usually notice first.',
        sections: [['Droppings and smear marks', 'Small dark droppings in cupboards and along skirting boards are the most common sign.'], ['Scratching at night', 'Noises in walls, lofts or under floors after dark usually mean activity.'], ['Gnawed packaging', 'Chewed food packets, cables or woodwork should be acted on quickly.']] },
      { slug: 'keeping-pests-out', title: 'Simple ways to keep pests out', intro: 'A little prevention makes most homes far less attractive to pests.',
        sections: [['Seal the gaps', 'Fill holes around pipes, vents and doors. A mouse needs a gap no wider than a pencil.'], ['Store food well', 'Keep dry food in sealed containers and clear up crumbs and spills.'], ['Manage waste', 'Use bins with lids and do not leave rubbish bags outside overnight.']] },
    ],
    images: { hero: 'pest control technician spraying', about: 'exterminator house inspection', feature: 'pest control worker' },
  },

  auto: {
    match: /auto|car |cars|mechanic|garage|tyre|tire|motor|vehicle|panel ?beat|smash|brake|exhaust/i,
    label: 'Auto repair',
    palette: { ink: '#16181d', brand: '#d2352b', brandDark: '#a3261e', accent: '#f5c542', soft: '#f4f4f6' },
    fonts: { head: 'Sora', body: 'Inter' },
    hero: 'Honest car servicing and repairs, <em>done right</em>.',
    sub: 'Servicing, diagnostics, brakes and repairs for all makes and models, with a clear quote before any work begins.',
    cta: 'Book your car in',
    chips: ['All makes & models', 'Quote before work starts', 'Clear explanations'],
    services: [
      ['Logbook & general servicing', 'Scheduled servicing to keep your car reliable and protect its value.', 'check'],
      ['Diagnostics', 'Warning light on? We find the fault and explain it in plain language.', 'sparkle'],
      ['Brakes & suspension', 'Pads, discs, shocks and steering checked and replaced where needed.', 'shield'],
      ['Engine & transmission', 'Repairs from minor leaks to major mechanical work.', 'wrench'],
      ['Tyres, batteries & air-con', 'Fitting, testing and re-gassing while you wait where possible.', 'clock'],
      ['Roadworthy inspections', 'Safety inspections and the repairs needed to pass.', 'star'],
    ],
    why: [
      ['No surprises', 'We call you with a price before doing anything beyond what was agreed.'],
      ['Explained simply', 'We show you the worn part and tell you what is urgent and what can wait.'],
      ['Quality parts', 'Parts chosen to suit your car and your budget.'],
      ['Back on the road quickly', 'Most services are completed the same day.'],
    ],
    faqs: [
      ['Do you service all makes?', 'Yes, we work on most makes and models. Call us if you are unsure about yours.'],
      ['How long does a service take?', 'A standard service is usually completed the same day.'],
      ['Will you call before extra work?', 'Always. Nothing beyond the agreed job is done without your approval.'],
      ['Can I wait while you work?', 'For shorter jobs, yes. Ask when you book.'],
    ],
    posts: [
      { slug: 'warning-lights-you-should-not-ignore', title: 'Warning lights you should not ignore', intro: 'Some dashboard lights are reminders. Others mean stop soon. Here are the important ones.',
        sections: [['Oil pressure', 'A red oil light means stop the engine as soon as it is safe. Driving on can cause serious damage.'], ['Engine temperature', 'An overheating engine needs to cool before it is driven again. Do not open the radiator cap while hot.'], ['Brake warning', 'A brake light that stays on should be checked before you drive any distance.']] },
      { slug: 'how-often-should-you-service-your-car', title: 'How often should you service your car?', intro: 'Regular servicing prevents most breakdowns. The right interval depends on how you drive.',
        sections: [['Follow the logbook', 'The manufacturer schedule is the baseline, usually set by distance or time, whichever comes first.'], ['Short trips count', 'Lots of short journeys are harder on oil and batteries, so do not stretch intervals.'], ['Listen to the car', 'New noises, smells or vibrations are worth a check between services.']] },
    ],
    images: { hero: 'auto mechanic workshop car repair', about: 'mechanic working under car', feature: 'car engine repair garage' },
  },

  trades: {
    match: /plumb|electric|roof|build|construct|hvac|heating|boiler|paint|decorat|landscap|garden|clean|locksmith|carpent|joiner|handyman|paving|fenc|removal/i,
    label: 'Trades & home services',
    palette: { ink: '#15212e', brand: '#1767c2', brandDark: '#114c90', accent: '#f59e0b', soft: '#eef4fb' },
    fonts: { head: 'Sora', body: 'Inter' },
    hero: 'Reliable local service, <em>done properly</em>.',
    sub: 'Quality workmanship for homes and businesses, with clear quotes and tidy work from start to finish.',
    cta: 'Get a free quote',
    chips: ['Free quotes', 'Tidy, respectful work', 'Local and reliable'],
    services: [
      ['Repairs', 'Fast, lasting fixes for everyday problems.', 'wrench'],
      ['Installations', 'New fittings and systems installed to a high standard.', 'check'],
      ['Maintenance', 'Planned upkeep that prevents bigger bills later.', 'shield'],
      ['Emergency call-outs', 'Urgent problems dealt with as quickly as possible.', 'clock'],
      ['Commercial work', 'Dependable service for landlords, shops and offices.', 'star'],
      ['Advice & inspections', 'Honest advice on what needs doing and what can wait.', 'sparkle'],
    ],
    why: [
      ['Clear pricing', 'A written quote before work begins.'],
      ['On time', 'We turn up when we say we will and keep you informed.'],
      ['Clean and careful', 'Your home is protected and left tidy.'],
      ['Work we stand behind', 'If something is not right, we come back and fix it.'],
    ],
    faqs: [
      ['Do you offer free quotes?', 'Yes. Get in touch with the details and we will arrange one.'],
      ['Which areas do you cover?', 'We work across the local area. Call to check your address.'],
      ['Do you handle small jobs?', 'Yes, no job is too small.'],
      ['How do I book?', 'Call, message or use the contact form and we will get back to you.'],
    ],
    posts: [],
    images: { hero: 'tradesman working tools', about: 'worker tools home repair', feature: 'construction worker house' },
  },

  generic: {
    match: /.*/,
    label: 'Local business',
    palette: { ink: '#1a1f2b', brand: '#2f5bea', brandDark: '#2043b8', accent: '#f6b73c', soft: '#f1f4fd' },
    fonts: { head: 'Sora', body: 'Inter' },
    hero: 'Friendly local service <em>you can rely on</em>.',
    sub: 'We look after our customers with honest advice, fair prices and work we are proud of.',
    cta: 'Get in touch',
    chips: ['Local and independent', 'Friendly advice', 'Fair, clear prices'],
    services: [
      ['Our core service', 'Describe your main service here in a sentence or two.', 'star'],
      ['A second service', 'Explain what is included and who it is for.', 'check'],
      ['A third service', 'Add the detail customers ask about most often.', 'sparkle'],
    ],
    why: [
      ['Customer first', 'We listen, advise honestly and do what we say.'],
      ['Clear pricing', 'You know the cost before we begin.'],
      ['Local', 'An independent business serving the local community.'],
      ['Quality', 'We take pride in getting the details right.'],
    ],
    faqs: [
      ['How do I get in touch?', 'Call, message or use the contact form and we will reply as soon as we can.'],
      ['Which areas do you cover?', 'We serve the local area. Contact us to check.'],
    ],
    posts: [],
    images: { hero: 'small business storefront', about: 'customer service team', feature: 'local shop interior' },
  },
};

Object.assign(PRESETS, require('./niches').NICHES);

// Order matters: specific niches are tested before broader ones.
const ORDER = ['dental', 'vet', 'tree', 'pest', 'phone', 'medical', 'carwash', 'garagedoor', 'solar', 'auto', 'pressure', 'gutter', 'roofing',
  'water', 'plumbing', 'hvac', 'electric', 'fencing', 'masonry', 'painting', 'gardening', 'cafe', 'restaurant', 'trades'];

// niche: a preset key chosen by the user; otherwise detect from the category, then the name, then the notes.
function pickPreset(details, niche) {
  if (niche && PRESETS[niche]) return { key: niche, ...PRESETS[niche] };
  for (const text of [details.category, details.name, details.notes]) {
    if (!text) continue;
    for (const key of ORDER) if (PRESETS[key].match.test(text + ' ')) return { key, ...PRESETS[key] };
  }
  return { key: 'generic', ...PRESETS.generic };
}

// For the niche picker in the app.
const nicheList = () => [...ORDER, 'generic'].map((key) => ({ key, label: PRESETS[key].label })).sort((a, b) => a.label.localeCompare(b.label));

module.exports = { PRESETS, pickPreset, nicheList };
