// Realistic seed data for the mock API. Dates are generated relative to
// "now" so the app always shows upcoming missions.

export const SEED_USERS = [
  { id: "u_ananya", name: "Ananya Iyer", city: "Bengaluru", bio: "UX designer. Weekend lake-cleanup regular.", reliability: 4.9, joinedAt: "2024-03-12" },
  { id: "u_rohan", name: "Rohan Mehta", city: "Bengaluru", bio: "Final-year CSE at RVCE. Into DSA and chai.", reliability: 4.7, joinedAt: "2024-07-02" },
  { id: "u_priya", name: "Priya Nair", city: "Bengaluru", bio: "Doctor in training. NEET PG 2027 aspirant.", reliability: 4.8, joinedAt: "2024-01-20" },
  { id: "u_arjun", name: "Arjun Reddy", city: "Bengaluru", bio: "Runs a small community library in HSR.", reliability: 5.0, joinedAt: "2023-11-08" },
  { id: "u_sneha", name: "Sneha Kulkarni", city: "Bengaluru", bio: "Product manager. Organises monthly book swaps.", reliability: 4.6, joinedAt: "2024-05-17" },
  { id: "u_vikram", name: "Vikram Singh", city: "Bengaluru", bio: "Ex-army, now teaching first aid on weekends.", reliability: 4.9, joinedAt: "2023-09-30" },
  { id: "u_kavya", name: "Kavya Sharma", city: "Bengaluru", bio: "UPSC 2027. Polity and ethics nerd.", reliability: 4.5, joinedAt: "2024-08-11" },
  { id: "u_aditya", name: "Aditya Joshi", city: "Bengaluru", bio: "Backend dev. Teaches coding to school kids.", reliability: 4.8, joinedAt: "2024-02-03" },
  { id: "u_meera", name: "Meera Pillai", city: "Bengaluru", bio: "Animal rescuer and foster parent to 3 indies.", reliability: 4.9, joinedAt: "2023-12-14" },
  { id: "u_karthik", name: "Karthik Rao", city: "Bengaluru", bio: "Cyclist. Plants trees on Sunday mornings.", reliability: 4.4, joinedAt: "2024-06-22" },
  { id: "u_ishita", name: "Ishita Banerjee", city: "Bengaluru", bio: "CA final. Happy to help with accounts.", reliability: 4.7, joinedAt: "2024-04-09" },
  { id: "u_farhan", name: "Farhan Qureshi", city: "Bengaluru", bio: "Photographer. Documents community events.", reliability: 4.6, joinedAt: "2024-09-01" },
  { id: "u_divya", name: "Divya Menon", city: "Bengaluru", bio: "Teacher. Runs free spoken-English classes.", reliability: 5.0, joinedAt: "2023-10-19" },
  { id: "u_siddharth", name: "Siddharth Gupta", city: "Mumbai", bio: "Beach cleanup crew lead at Juhu.", reliability: 4.8, joinedAt: "2023-08-25" },
  { id: "u_neha", name: "Neha Agarwal", city: "Delhi", bio: "JEE mentor. IIT Delhi alum.", reliability: 4.7, joinedAt: "2024-02-28" },
  { id: "u_rahul", name: "Rahul Deshmukh", city: "Pune", bio: "Startup founder. Organises tech meetups.", reliability: 4.5, joinedAt: "2024-03-30" },
  { id: "u_lakshmi", name: "Lakshmi Venkatesh", city: "Chennai", bio: "Marine biology student. Turtle walks!", reliability: 4.9, joinedAt: "2024-01-07" },
  { id: "u_harsh", name: "Harsh Patel", city: "Hyderabad", bio: "Food bank volunteer for 4 years.", reliability: 4.6, joinedAt: "2023-07-15" },
];

function at(daysFromNow, hour, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function nextWeekday(target, hour, minute = 0) {
  // target: 0 = Sunday … 6 = Saturday
  const today = new Date().getDay();
  const diff = (target - today + 7) % 7 || 7;
  return at(diff, hour, minute);
}

export function buildSeedMissions() {
  return [
    {
      id: "m_ulsoor_cleanup",
      title: "Ulsoor Lake shoreline cleanup",
      category: "volunteer",
      description:
        "We're clearing plastic and debris along the eastern shoreline of Ulsoor Lake. Gloves, bags and grabbers provided by the BBMP ward office. Bring a water bottle — we'll finish with filter coffee at the boat club.",
      location: { name: "Ulsoor Lake, Boat Club gate", area: "Halasuru", city: "Bengaluru", lat: 12.983, lng: 77.62 },
      startsAt: nextWeekday(6, 7, 0),
      durationHours: 3,
      spotsTotal: 25,
      hostId: "u_ananya",
      memberIds: ["u_ananya", "u_karthik", "u_meera", "u_farhan", "u_divya", "u_aditya", "u_sneha", "u_vikram", "u_arjun", "u_rohan", "u_ishita", "u_kavya", "u_priya", "u_siddharth"],
      requirements: ["Closed-toe shoes", "Reusable water bottle", "Sunscreen"],
      tags: ["Environment", "Outdoors", "Beginner friendly"],
    },
    {
      id: "m_dsa_group",
      title: "DSA prep group — graphs & DP",
      category: "study",
      description:
        "Three of us are preparing for placement season and want two more people to grind LeetCode mediums together. We meet at a quiet café, solve 3 problems in 90 minutes, then discuss approaches on a whiteboard.",
      location: { name: "Third Wave Coffee, 100 Feet Rd", area: "Indiranagar", city: "Bengaluru", lat: 12.9784, lng: 77.6408 },
      startsAt: at(1, 18, 30),
      durationHours: 2,
      spotsTotal: 5,
      hostId: "u_rohan",
      memberIds: ["u_rohan", "u_aditya", "u_karthik"],
      requirements: ["Laptop", "Solved at least 50 problems"],
      tags: ["Placements", "Intermediate"],
      study: { subject: "Data Structures & Algorithms", exam: "Campus placements", level: "Intermediate" },
    },
    {
      id: "m_groceries_elderly",
      title: "Weekly groceries for an elderly couple",
      category: "help",
      description:
        "Mr. and Mrs. Rao (both 80+) live alone on the 3rd floor without a lift. Their son is abroad. We need one or two kind people to pick up groceries from the Nilgiris store nearby and carry them upstairs. The list and money will be ready.",
      location: { name: "Nilgiris, 4th Block", area: "Jayanagar", city: "Bengaluru", lat: 12.9299, lng: 77.5826 },
      startsAt: at(0, 17, 0),
      durationHours: 1,
      spotsTotal: 2,
      hostId: "u_divya",
      memberIds: ["u_divya"],
      requirements: ["Comfortable with stairs", "Speaks Kannada or Hindi"],
      tags: ["Urgent", "Elderly care"],
      urgent: true,
    },
    {
      id: "m_book_swap",
      title: "Sunday book swap in Cubbon Park",
      category: "event",
      description:
        "Bring 2–3 books you've loved and take home something new. Fiction, non-fiction, regional languages — all welcome. We set up mats under the bamboo grove near the library. Kids' corner included!",
      location: { name: "Cubbon Park, near State Central Library", area: "Cubbon Park", city: "Bengaluru", lat: 12.9763, lng: 77.5929 },
      startsAt: nextWeekday(0, 9, 0),
      durationHours: 3,
      spotsTotal: 60,
      hostId: "u_sneha",
      memberIds: ["u_sneha", "u_ananya", "u_divya", "u_ishita", "u_kavya", "u_priya", "u_meera", "u_farhan", "u_rohan", "u_arjun", "u_vikram", "u_aditya", "u_karthik", "u_neha", "u_rahul", "u_lakshmi", "u_harsh", "u_siddharth", "u_ananya", "u_sneha"].filter((v, i, a) => a.indexOf(v) === i),
      requirements: ["2–3 books in good condition"],
      tags: ["Community", "Family friendly"],
    },
    {
      id: "m_neet_pg",
      title: "NEET PG revision — Pharmacology",
      category: "study",
      description:
        "Rapid revision of pharmacology high-yield topics with MCQ practice. I'll bring Marrow notes; let's quiz each other. Library has AC and Wi-Fi.",
      location: { name: "Jayanagar Public Library", area: "Jayanagar", city: "Bengaluru", lat: 12.9256, lng: 77.5838 },
      startsAt: at(2, 10, 0),
      durationHours: 3,
      spotsTotal: 4,
      hostId: "u_priya",
      memberIds: ["u_priya", "u_ishita"],
      requirements: ["MBBS final year or intern"],
      tags: ["Medical", "Advanced"],
      study: { subject: "Pharmacology", exam: "NEET PG", level: "Advanced" },
    },
    {
      id: "m_tree_planting",
      title: "Plant 200 saplings at Hebbal Lake",
      category: "volunteer",
      description:
        "In partnership with a local nursery, we're planting native species — neem, honge, jamun — along the Hebbal Lake bund. Saplings and tools provided. Morning snacks sponsored by the RWA.",
      location: { name: "Hebbal Lake, North gate", area: "Hebbal", city: "Bengaluru", lat: 13.0358, lng: 77.597 },
      startsAt: nextWeekday(0, 6, 30),
      durationHours: 4,
      spotsTotal: 40,
      hostId: "u_karthik",
      memberIds: ["u_karthik", "u_arjun", "u_meera", "u_vikram", "u_ananya", "u_farhan", "u_aditya", "u_rohan", "u_divya"],
      requirements: ["Old clothes you don't mind getting muddy", "Cap"],
      tags: ["Environment", "Outdoors"],
    },
    {
      id: "m_first_aid",
      title: "Free CPR & first-aid workshop",
      category: "event",
      description:
        "A hands-on 2-hour session covering CPR, choking, burns and bleeding control. Taught by a certified trainer with mannequins. Certificates of participation for everyone.",
      location: { name: "HSR Club House, Sector 2", area: "HSR Layout", city: "Bengaluru", lat: 12.9116, lng: 77.6474 },
      startsAt: nextWeekday(6, 16, 0),
      durationHours: 2,
      spotsTotal: 30,
      hostId: "u_vikram",
      memberIds: ["u_vikram", "u_priya", "u_sneha", "u_kavya", "u_ishita", "u_divya", "u_arjun", "u_ananya", "u_meera", "u_aditya", "u_karthik", "u_rohan", "u_farhan", "u_neha", "u_rahul", "u_harsh", "u_lakshmi", "u_siddharth", "u_ananya"].filter((v, i, a) => a.indexOf(v) === i),
      requirements: ["Age 16+"],
      tags: ["Health", "Skill building"],
    },
    {
      id: "m_upsc_polity",
      title: "UPSC Prelims — Polity answer writing",
      category: "study",
      description:
        "Daily answer-writing practice for GS-II. We pick one PYQ, write for 20 minutes, then peer-review using a simple rubric. Serious aspirants only please.",
      location: { name: "Malleshwaram 18th Cross Library", area: "Malleshwaram", city: "Bengaluru", lat: 13.0035, lng: 77.571 },
      startsAt: at(1, 7, 0),
      durationHours: 1.5,
      spotsTotal: 6,
      hostId: "u_kavya",
      memberIds: ["u_kavya", "u_ishita", "u_divya", "u_sneha"],
      requirements: ["Laxmikanth (latest edition)", "A4 sheets"],
      tags: ["Civil services", "Daily"],
      study: { subject: "Indian Polity", exam: "UPSC CSE", level: "Intermediate" },
    },
    {
      id: "m_dog_shelter",
      title: "Walk & feed dogs at a rescue shelter",
      category: "volunteer",
      description:
        "Our shelter houses 40+ rescued indies. Help us with morning walks, feeding and cleaning kennels. A great way to spend time with the friendliest dogs in the city.",
      location: { name: "Paws & Hope Shelter", area: "Whitefield", city: "Bengaluru", lat: 12.9698, lng: 77.75 },
      startsAt: at(3, 8, 0),
      durationHours: 3,
      spotsTotal: 8,
      hostId: "u_meera",
      memberIds: ["u_meera", "u_ananya", "u_farhan"],
      requirements: ["Comfortable around dogs", "Up-to-date tetanus shot"],
      tags: ["Animals", "Recurring"],
    },
    {
      id: "m_wheelchair_help",
      title: "Need help moving a wheelchair-bound neighbour",
      category: "help",
      description:
        "My neighbour Shanthamma needs to get to a hospital appointment at Manipal, Old Airport Road. The building lift is under repair. Looking for two strong, gentle people to help carry her down two floors. Cab is booked.",
      location: { name: "Domlur 2nd Stage", area: "Domlur", city: "Bengaluru", lat: 12.961, lng: 77.6387 },
      startsAt: at(1, 9, 30),
      durationHours: 1,
      spotsTotal: 2,
      hostId: "u_arjun",
      memberIds: ["u_arjun"],
      requirements: ["Able to lift safely"],
      tags: ["Urgent", "Accessibility"],
      urgent: true,
    },
    {
      id: "m_coding_kids",
      title: "Teach Scratch coding to Class 6 kids",
      category: "volunteer",
      description:
        "A government school in Koramangala has a new computer lab. We run a fun, project-based Scratch session every Saturday. No teaching experience needed — we'll share the lesson plan.",
      location: { name: "Govt. Higher Primary School, 6th Block", area: "Koramangala", city: "Bengaluru", lat: 12.9352, lng: 77.6245 },
      startsAt: nextWeekday(6, 10, 0),
      durationHours: 2,
      spotsTotal: 6,
      hostId: "u_aditya",
      memberIds: ["u_aditya", "u_rohan", "u_sneha", "u_divya", "u_karthik"],
      requirements: ["Basic computer skills", "Patience"],
      tags: ["Education", "Kids"],
    },
    {
      id: "m_bellandur",
      title: "Bellandur Lake bird count",
      category: "event",
      description:
        "Join birders and photographers for a citizen-science bird count. We'll log sightings on eBird. Binoculars available to borrow. Expect herons, kingfishers and, if lucky, a marsh harrier.",
      location: { name: "Bellandur Lake, Ecospace side", area: "Bellandur", city: "Bengaluru", lat: 12.9352, lng: 77.6784 },
      startsAt: nextWeekday(0, 6, 0),
      durationHours: 2.5,
      spotsTotal: 15,
      hostId: "u_farhan",
      memberIds: ["u_farhan", "u_karthik", "u_meera", "u_ananya", "u_vikram", "u_arjun", "u_divya"],
      requirements: ["Muted clothing", "Binoculars (optional)"],
      tags: ["Nature", "Photography"],
    },
    {
      id: "m_cat_exam",
      title: "CAT quant mock & discussion",
      category: "study",
      description:
        "Timed sectional mock (40 min) followed by a discussion of shortcuts. We alternate who brings the mock. Currently 92–97 percentile range.",
      location: { name: "WeWork Galaxy, Residency Rd", area: "MG Road", city: "Bengaluru", lat: 12.9716, lng: 77.6074 },
      startsAt: at(4, 19, 0),
      durationHours: 2,
      spotsTotal: 5,
      hostId: "u_ishita",
      memberIds: ["u_ishita", "u_sneha"],
      requirements: ["Calculator not allowed 🙂"],
      tags: ["MBA", "Intermediate"],
      study: { subject: "Quantitative Aptitude", exam: "CAT", level: "Intermediate" },
    },
    {
      id: "m_blood_donation",
      title: "Blood donation drive — volunteers needed",
      category: "help",
      description:
        "Rotary and a local blood bank are running a donation camp. We need volunteers to manage registration, guide donors and serve refreshments. Donors are welcome too!",
      location: { name: "Electronic City Phase 1, Infosys Gate 2", area: "Electronic City", city: "Bengaluru", lat: 12.8452, lng: 77.6602 },
      startsAt: at(5, 9, 0),
      durationHours: 5,
      spotsTotal: 12,
      hostId: "u_vikram",
      memberIds: ["u_vikram", "u_priya", "u_aditya", "u_ishita"],
      requirements: ["Friendly with people"],
      tags: ["Health", "Community"],
    },
    {
      id: "m_juhu",
      title: "Juhu Beach morning cleanup",
      category: "volunteer",
      description:
        "Our 200th week cleaning Juhu! Join 100+ Mumbaikars to clear plastic from the shoreline before high tide. Meet at the Juhu Koliwada end.",
      location: { name: "Juhu Beach, Koliwada end", area: "Juhu", city: "Mumbai", lat: 19.0988, lng: 72.8267 },
      startsAt: nextWeekday(0, 7, 0),
      durationHours: 2,
      spotsTotal: 150,
      hostId: "u_siddharth",
      memberIds: ["u_siddharth", "u_neha", "u_rahul", "u_harsh", "u_lakshmi"],
      requirements: ["Gloves", "Old shoes"],
      tags: ["Environment", "Beach"],
    },
    {
      id: "m_jee_delhi",
      title: "JEE Advanced physics doubt session",
      category: "study",
      description:
        "Free doubt-clearing session for JEE Advanced aspirants focusing on rotational mechanics and electrostatics. Bring your toughest problems.",
      location: { name: "Lodhi Garden, near Bara Gumbad", area: "Lodhi Colony", city: "Delhi", lat: 28.5931, lng: 77.2197 },
      startsAt: at(3, 16, 0),
      durationHours: 2,
      spotsTotal: 10,
      hostId: "u_neha",
      memberIds: ["u_neha", "u_rahul"],
      requirements: ["Class 12 / dropper"],
      tags: ["Engineering", "Advanced"],
      study: { subject: "Physics", exam: "JEE Advanced", level: "Advanced" },
    },
    {
      id: "m_pune_meetup",
      title: "Founders & builders chai meetup",
      category: "event",
      description:
        "Informal meetup for early-stage founders, indie hackers and designers. 5-minute demos, then open networking over cutting chai.",
      location: { name: "Vaishali, FC Road", area: "Shivajinagar", city: "Pune", lat: 18.5236, lng: 73.841 },
      startsAt: at(6, 18, 0),
      durationHours: 2,
      spotsTotal: 40,
      hostId: "u_rahul",
      memberIds: ["u_rahul", "u_siddharth", "u_neha"],
      requirements: [],
      tags: ["Startups", "Networking"],
    },
    {
      id: "m_turtle_walk",
      title: "Olive Ridley turtle walk",
      category: "volunteer",
      description:
        "Night patrol along Besant Nagar beach to locate turtle nests and move eggs to the hatchery. Wear dark clothes; no flash photography.",
      location: { name: "Besant Nagar Beach", area: "Besant Nagar", city: "Chennai", lat: 13.0003, lng: 80.2668 },
      startsAt: at(2, 23, 0),
      durationHours: 4,
      spotsTotal: 20,
      hostId: "u_lakshmi",
      memberIds: ["u_lakshmi", "u_harsh", "u_neha", "u_siddharth"],
      requirements: ["Torch with red filter", "Age 18+"],
      tags: ["Wildlife", "Night"],
    },
    {
      id: "m_food_bank",
      title: "Pack 500 meal kits at the food bank",
      category: "help",
      description:
        "Help pack dry-ration kits for migrant families. Assembly-line style, music on, lots of fun. Lunch provided.",
      location: { name: "Necklace Road community hall", area: "Khairatabad", city: "Hyderabad", lat: 17.4239, lng: 78.4738 },
      startsAt: at(4, 10, 0),
      durationHours: 4,
      spotsTotal: 30,
      hostId: "u_harsh",
      memberIds: ["u_harsh", "u_lakshmi", "u_rahul", "u_neha", "u_siddharth"],
      requirements: [],
      tags: ["Food", "Community"],
    },
  ].map((m, i) => ({
    ...m,
    urgent: Boolean(m.urgent),
    createdAt: at(-(i % 6) - 1, 12),
  }));
}

// Study-mate profiles for some seed users (same shape as GET /study/profile).
const ALL_DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const days = (list, slots) => list.map((day) => ({ day, slots }));

export const SEED_STUDY_PROFILES = [
  { userId: "u_rohan", subjects: ["Data Structures & Algorithms", "System Design"], exam: "Campus placements", level: "Intermediate", availability: days(["mon", "wed", "fri"], ["evening"]), mode: "either", location: { lat: 12.9784, lng: 77.6408 }, bio: "Grinding LeetCode mediums. Happy to pair on DP." },
  { userId: "u_aditya", subjects: ["Data Structures & Algorithms", "Web Development"], exam: "Campus placements", level: "Advanced", availability: days(["sat", "sun"], ["morning", "afternoon"]), mode: "in_person", location: { lat: 12.9698, lng: 77.6499 }, bio: "Can explain graphs on a whiteboard for hours." },
  { userId: "u_priya", subjects: ["Pharmacology", "Pathology"], exam: "NEET PG", level: "Advanced", availability: days(["tue", "thu", "sat"], ["morning"]), mode: "either", location: { lat: 12.9352, lng: 77.6245 }, bio: "Spaced repetition + mock tests every Sunday." },
  { userId: "u_kavya", subjects: ["Indian Polity", "Ethics"], exam: "UPSC CSE", level: "Intermediate", availability: days(ALL_DAYS, ["morning"]), mode: "online", location: null, bio: "Answer-writing practice partner wanted." },
  { userId: "u_ishita", subjects: ["Quantitative Aptitude", "Accounts"], exam: "CAT", level: "Intermediate", availability: days(["mon", "tue", "wed", "thu"], ["night"]), mode: "online", location: null, bio: "CA final + CAT prep. Night owl." },
  { userId: "u_neha", subjects: ["Physics", "Mathematics"], exam: "JEE Advanced", level: "Advanced", availability: days(["sat", "sun"], ["afternoon", "evening"]), mode: "online", location: null, bio: "IIT Delhi alum. Mentoring JEE aspirants." },
  { userId: "u_karthik", subjects: ["Data Structures & Algorithms"], exam: "Campus placements", level: "Beginner", availability: days(["tue", "thu"], ["evening"]), mode: "in_person", location: { lat: 12.9716, lng: 77.6412 }, bio: "Just started with arrays and strings." },
];

// A few chat messages so seed missions don't open to an empty chat.
export function buildSeedMessages() {
  const ago = (min) => new Date(Date.now() - min * 60 * 1000).toISOString();
  return [
    { id: "msg_1", missionId: "m_ulsoor_cleanup", type: "text", text: "Hi all! Gloves and bags are sorted. Meet at the Boat Club gate 🌿", senderId: "u_ananya", createdAt: ago(600) },
    { id: "msg_2", missionId: "m_ulsoor_cleanup", type: "text", text: "Can I bring my younger brother? He's 15.", senderId: "u_karthik", createdAt: ago(540) },
    { id: "msg_3", missionId: "m_ulsoor_cleanup", type: "text", text: "Of course! Just make sure he wears closed shoes.", senderId: "u_ananya", createdAt: ago(530) },
    { id: "msg_4", missionId: "m_dsa_group", type: "text", text: "Tomorrow: 2 graph problems + 1 DP. I'll share links in the morning.", senderId: "u_rohan", createdAt: ago(200) },
    { id: "msg_5", missionId: "m_dsa_group", type: "text", text: "👍 bringing a whiteboard marker", senderId: "u_aditya", createdAt: ago(180) },
  ];
}
