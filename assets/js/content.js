/* =========================================================================
   Neurotech@Penn — site content
   -------------------------------------------------------------------------
   This is the ONE file to edit when people, projects, events or links change.
   Save it, commit, push: the pages read it in the browser.
   (Newsletters live in newsletters.js, next to this file.)
   Dates use ISO format (YYYY-MM-DD, times are 24h local Philadelphia time).
   ========================================================================= */

window.NTP = {

  /* ---------- links used across the site ----------
     An empty "" hides the link everywhere. */
  links: {
    pennClubs: "https://pennclubs.com/club/neurotechpenn-nap/",
    linkedin: "https://www.linkedin.com/company/penn-neurotech",
    discord: "https://discord.gg/gyQdZsWyeP",       // where most of the talking happens; use an invite that never expires
    whatsapp: "https://chat.whatsapp.com/CyaGIf04j8jGX8tmBey2QQ",
    newsletter: "https://groups.google.com/g/neurotech_at_penn",
    newsletterFeed: "https://script.google.com/macros/s/AKfycbwVHUqKVgjcn41NYc3pK5vd3Oa8fXI5rQlUqpVZP8Szd6gVbeDiTTTP2c4KCkJL3gonFA/exec",   // new issues appear by themselves: see README, "The newsletter"
    instagram: "https://www.instagram.com/penn.neurotech/",
    youtube: "https://www.youtube.com/@PennNeurotech",
    spotify: "https://open.spotify.com/user/31smnwjvheslyw6rb2y2hp2zsyme",
    github: "https://github.com/penn-neurotech",
    email: "",              // e.g. the club's Gmail address
    neurohack: "https://global-neurohack.github.io/2027.github.io/",
    neurohackApply: "",     // paste the application form here when it opens: the "stay tuned" notes turn into a button
    interestForm: "https://pennclubs.com/club/neurotechpenn-nap/" // swap for a Google Form when you have one
  },

  /* ---------- the moving banner on the home page: add, remove or reorder words as you like ---------- */
  banner: ["EEG", "Spike sorting", "EMG", "Deep brain stimulation", "P300", "Neurofeedback", "Neural decoding", "Prosthetics", "Open hardware",
    "Calcium imaging", "SSVEP", "Neuroethics", "ECoG", "Cochlear implants", "fNIRS", "Motor imagery", "Neuropixels", "Robotic hands", "Closed loops", "Speech decoding"],

  /* ---------- home-page numbers (keep them honest) ---------- */
  stats: [
    { value: 100, suffix: "+", label: "students registered on Penn Clubs" },
    { value: 3, suffix: "", label: "projects finished, from idea to working demo" },
    { value: 5, suffix: "", label: "of us sent to Global NeuroHack 2026 in San Francisco" },
    { value: 2025, suffix: "", label: "founded, fall semester", plain: true }
  ],

  /* ---------- people ----------
     To add somebody, copy a line, change it, done. Only name, role and group are required.
       group     one of the ids in peopleGroups below. A group with nobody in it stays hidden.
       about     two or three sentences, 175 to 200 characters, so that everybody gets the same room
       linkedin  full address (leave out what comes after a "?")
       link      an extra link:  link: ["The podcast", "https://…"]
       photo     "assets/img/team/name.jpg" (upright, about 800 × 1000 px). Without a photo the
                 page draws a neuron.
       cell      which neuron: pyramidal, purkinje, basket, motor, chandelier, bipolar, economo,
                 cajal, granule, starburst or sensory. Leave it out and the name decides.
     When somebody graduates, change their group to "alumni". */
  people: [
    { name: "Aniruddah Manikandan", role: "Co-President", group: "board", cell: "pyramidal",
      about: "Studies robotics at Penn. Led the team that taught a self-driving race car to dribble a tennis ball. Now it's drone swarms that learn to play tag, indoor GPS out of Wi-Fi, and a camera that paints.",
      link: ["The soccer car", "https://roboracer.ai/news/ancara-messi-f1tenth-meets-rocket-league"],
      linkedin: "https://www.linkedin.com/in/aniruddahmanikandan" },
    { name: "Ksenija Tasich", role: "Co-President", group: "board", cell: "purkinje",
      about: "PhD student in Bioengineering. Co-author of a 2026 paper on soft EEG electrodes that work without gel, keep recording for more than four hours and can stay on during magnetic brain stimulation.",
      link: ["The paper", "https://doi.org/10.1002/advs.202511486"],
      linkedin: "https://www.linkedin.com/in/ksenija-tasich" },
    { name: "Lindsay Yao", role: "Treasurer", group: "board", cell: "basket",
      about: "Studies at Wharton. Does deep-dives into reimbursement trends in the healthcare industry: who pays for a treatment, how much, and how that's changing. Has also played golf for Penn.",
      linkedin: "https://www.linkedin.com/in/lindsayyao" },
    { name: "Krishna Sargur", role: "Outreach Chair", group: "board", cell: "motor",
      about: "PhD student in Bioengineering. Works on how the motor cortex encodes finger movements, and was on the team that won the 2025 brain–computer interface competition in one of Penn's courses.",
      linkedin: "https://www.linkedin.com/in/krishna-sargur" },
    { name: "Arsenii Litus", role: "Project Lead", group: "board", cell: "chandelier",
      about: "Won several hackathons and had a full-time job in IT at 17. Studied management at the University of Alberta, worked as a consultant at IBM Canada, and now keeps the club's projects moving.",
      linkedin: "https://www.linkedin.com/in/arsenii-litus" },
    { name: "Anouchka Fabert", role: "Communications Lead", group: "board", cell: "bipolar",
      about: "Studies cognitive neuroscience, class of 2028, and has been a fellow at Penn's Writing Center. Hosts Synaptech News, a podcast with the founders and investors behind new neurotech.",
      link: ["The podcast", "https://open.spotify.com/show/0340CKCvJVg0OxAroSsdUC"],
      linkedin: "https://www.linkedin.com/in/anouchka-fabert" },
    { name: "Ruoyu Wu", role: "Communications Lead", group: "board", cell: "economo",
      about: "Master's student in Bioengineering. Came to Penn after a double major in neural science and data science at NYU Shanghai, and now gets the club's news out together with Anouchka.",
      linkedin: "https://www.linkedin.com/in/ruoyu-wu-atupenn" },

    { name: "Jimin Jung", role: "Co-founder", group: "alumni", cell: "cajal",
      about: "Co-founded the club in September 2025 and was its first president. Received an honorable mention for teaching from Penn Engineering in 2026, and was an All-America Scholar in college golf.",
      linkedin: "https://www.linkedin.com/in/jimin-jung-55296a269" }
  ],

  /* the sections of the team page, in order */
  peopleGroups: [
    { id: "board", kicker: "The people", title: "The board.",
      intro: "Until we have proper photos, everyone is drawn as a neuron. Hover over one, or tap it, to make it fire.",
      invite: { title: "You, maybe?", text: "Board applications go out with the newsletter. The last round opened in August 2026.", link: "join.html" } },
    { id: "leads", kicker: "Leads", title: "Project leads.", intro: "" },
    { id: "advisors", kicker: "Advising", title: "Mentors & advisors.", intro: "" },
    { id: "alumni", kicker: "Alumni", title: "They were here first.", intro: "The people who built the club and have since moved on." }
  ],

  /* ---------- finished projects ----------
     Each one has its own page in _build/pages/projects/.
     poster: the animated drawing, made in assets/js/projects/posters.js. For a new project,
             a picture is easier: image: "assets/img/projects/….jpg" instead of poster
     summary, path, button: for the big band on the projects page. path is what the signal goes through
     media:  photos and videos, shown on the project's page once there are any, for example
             media: [{ src: "assets/img/projects/rave-demo.jpg", alt: "…", caption: "Demo day" },
                     { video: "https://www.youtube.com/watch?v=…", caption: "The demo" }] */
  finished: [
    { id: "neurorave", code: "NTP-01", name: "NeuroRave", poster: "rave", page: "projects/neurorave.html", when: "Spring 2026",
      oneLiner: "An EEG cap picks the music. When your focus changes, so does the song.",
      summary: "An EEG cap, a laptop and a Spotify account. NeuroRave listens to one rhythm in your brain signals, decides whether you're calm, focused, deeply focused or hyped, and picks the next song to match. If your focus slips, it buzzes.",
      path: ["EEG cap", "alpha rhythm", "mood", "next song"], button: "Steer it yourself",
      tags: ["EEG", "Real time", "Python", "Spotify"],
      repo: "https://github.com/penn-neurotech/neuro-rave", media: [] },
    { id: "dance", code: "NTP-02", name: "The NeuroHack dance game", poster: "dance", page: "projects/neurohack-game.html", when: "April 2026",
      oneLiner: "A dance game played through a neural decoder, built in a weekend on Science's headset.",
      summary: "Five of us went to a hackathon in San Francisco and came home with this. You press what lights up, and a decoder has to work out what you pressed from made-up neural signals. Get it right and the dancer grows. Get it wrong and somebody throws sardines.",
      path: ["controller", "64 fake neurons", "ridge model", "disco"], button: "Play it",
      tags: ["Decoding", "Ridge regression", "Hackathon", "Game"],
      media: [] },
    { id: "fingers", code: "NTP-03", name: "Finger movement predictor", poster: "fingers", page: "projects/finger-movement.html", when: "April 2026",
      oneLiner: "Which finger is moving, worked out from electrodes on the surface of the brain.",
      summary: "Three people with electrodes on the surface of their brains moved one finger at a time, and a glove kept track. A neural network and a much simpler model had to work out the same thing from the brain signals alone. Some fingers were easier to read than others.",
      path: ["electrodes", "two models", "five fingers"], button: "Pick a finger",
      tags: ["ECoG", "Deep learning", "Ridge regression", "Open data"],
      media: [] }
  ],

  /* ---------- project ideas ----------
     status: "open" (we want a team for this) or "planning" (still working out the details)
     signal: picks the drawing: "ssvep" | "eeg" | "emg" | "spikes" | "alpha" | "eog" | "pcb" | "text"
     When a team finishes one, give it a page and move it to "finished" above. */
  ideas: [
    { id: "glance", code: "Idea 01", name: "Glance", status: "open", signal: "ssvep",
      oneLiner: "A speller you control by looking at flickering letters.",
      description: "Every key on the screen flickers at its own rate. Look at one, and your visual cortex starts to follow that rate, strongly enough to pick up with EEG at the back of the head. We'd start with four keys and add more until it breaks. Flicker can trigger seizures in people with photosensitive epilepsy, so screening comes before any demo.",
      first: "Find one flickering square in somebody's EEG.",
      suits: "Python, front end, and people who like careful experiments.",
      tags: ["EEG", "SSVEP", "Real time"] },
    { id: "grip", code: "Idea 02", name: "Grip", status: "open", signal: "emg",
      oneLiner: "A 3D-printed hand that follows your forearm muscles.",
      description: "Two electrodes on the forearm, a small classifier on a microcontroller, and a printed hand with four grips. If that works, the next step is proportional control, so that a soft squeeze gives a soft grip.",
      first: "Tell “open” from “close” with two electrodes.",
      suits: "Mechanical engineers, and anyone who likes Arduino.",
      tags: ["EMG", "Robotics", "Hardware"] },
    { id: "spikebench", code: "Idea 03", name: "SpikeBench", status: "open", signal: "spikes",
      oneLiner: "Do spike sorters agree with each other?",
      description: "Spike sorting turns the voltage on a probe into single neurons, and different programs can find different neurons in the same recording. We'd run several open-source sorters on the same public recordings from the DANDI archive and measure where they agree. You need a laptop and no hardware at all.",
      first: "Get one sorter to run on one recording.",
      suits: "Anyone who is comfortable with NumPy.",
      tags: ["Spikes", "Open data", "Python"] },
    { id: "mindprivacy", code: "Idea 04", name: "Mind the Data", status: "open", signal: "text",
      oneLiner: "A plain-English guide to who owns your brain data.",
      description: "Several US states have passed laws about neural data, and the laws don't match. This one is a written guide: what each law covers, where the gaps are, and what a student with a headset and three volunteers should actually do.",
      first: "Read one law and explain it on one page.",
      suits: "Writers, future lawyers, Wharton people and skeptics.",
      tags: ["Neuroethics", "Policy", "Writing"] },
    { id: "brainboard", code: "Idea 05", name: "Brainboard", status: "planning", signal: "pcb",
      oneLiner: "An open EEG board on a student budget.",
      description: "Research amplifiers cost thousands of dollars. The idea is a small open-hardware board: four channels, a proper EEG front end, a microcontroller that sends the data over Wi-Fi, and battery power only. We still have to settle the parts, the budget and the safety review.",
      first: "Compare three open designs and pick the parts.",
      suits: "People who have used KiCad, or want to.",
      tags: ["Hardware", "PCB", "Open source"] },
    { id: "blink", code: "Idea 06", name: "Blink", status: "planning", signal: "eog",
      oneLiner: "Steer a simulated wheelchair with your eyes.",
      description: "Moving your eyes changes the voltage around them, and that signal is much bigger than EEG. Glances would steer and a deliberate double blink would select. It all happens in a simulator, so nobody gets driven into a wall. We want somebody who uses a power chair on the team from the first week.",
      first: "Record left, right and blink, and see how far a simple threshold gets.",
      suits: "Game developers, and people who work on accessibility.",
      tags: ["EOG", "Accessibility", "Unity"] },
    { id: "fieldnotes", code: "Idea 07", name: "Fieldnotes", status: "planning", signal: "eeg",
      oneLiner: "Can a headband tell when you've stopped paying attention?",
      description: "NeuroRave gives you a focus score, but nobody has checked that score against how well people actually concentrate. This would be a small study to find out: people read, a headband scores their attention, and we compare the score with how they do on questions about the text. It needs a faculty mentor and approval from Penn's review board first.",
      first: "Write the one-page protocol.",
      suits: "Psychology and neuroscience students who want to design a study.",
      tags: ["EEG", "Attention", "Study design"] }
  ],

  /* ---------- events ----------
     Past and upcoming sort themselves by date.
     start/end: "YYYY-MM-DDTHH:MM", or only "YYYY-MM-DD" when it takes the whole day
     type:      meeting | talk | journal club | demo | hackathon | symposium | workshop | social
     Optional:  host (when somebody else runs it), poster (a picture, shown once the event is over),
                link + linkText, issue (id of a newsletter), video (address of the recording on YouTube:
                the event then gets a "Watch it" link),
                apply + soon (the name of a link at the top of this file, and what to say while it is empty),
                speakers: [["Name", "where they work or study"]]  (they also appear under "Who's been here") */
  events: [
    { id: "neurohack-2027", title: "Global NeuroHack 2027", type: "hackathon", start: "2027-04-09", end: "2027-04-11", place: "Frontier Tower, San Francisco",
      blurb: "48 hours, with student teams from around the world. We help organize it and we're sending Penn students again.",
      apply: "neurohackApply", soon: "The application isn't open yet, so stay tuned.",
      link: "events.html#neurohack", linkText: "More about it" },
    { id: "biohybrid-2027", poster: "assets/img/posters/biohybrid-symposium-2027.webp", title: "Penn Biohybrid Neural Interfaces Symposium", type: "symposium", start: "2027-01-14", place: "Singh Center for Nanotechnology",
      host: "Hosted by D. Kacy Cullen and Flavia Vitale",
      blurb: "The first one ever. George Malliaras (Cambridge), Rylie Green (Imperial College London) and Alan Mardinly (Science Corporation) give the keynotes, and there's a student poster session. Open to students, postdocs, faculty and researchers.",
      link: "https://forms.gle/ZAPMF6BVCzeawKECA", linkText: "RSVP" },

    { id: "meeting-3-f26", title: "Nanomaterials and bioelectronics for neural engineering", type: "talk", start: "2026-11-23T18:00", end: "2026-11-23T19:00", place: "Greenberg Lounge, Room 114",
      blurb: "Third general meeting. Erin Collins makes electronics for brain–computer interfaces in Yuanwen Jiang's group.",
      speakers: [["Erin Collins", "Master's student in Materials Science and Engineering, Penn"]], issue: "fall-2026-4" },
    { id: "meeting-2-f26", title: "Managing epilepsy with AI, in real time", type: "talk", start: "2026-11-11T18:00", end: "2026-11-11T19:00", place: "Towne Building, Room 225",
      blurb: "Second general meeting, and the first night of our Neurotech Research Series. Zack Goldblum and Haoer Shi work with Brian Litt, and their paper had just come out in Nature Medicine.",
      speakers: [["Zack Goldblum", "Graduate student in Bioengineering, Penn"], ["Haoer Shi", "Graduate student in Bioengineering, Penn"]],
      link: "https://doi.org/10.1038/s41591-026-04680-4", linkText: "The paper", issue: "fall-2026-3" },
    { id: "meeting-1-f26", title: "First general meeting of the year", type: "meeting", start: "2026-10-21T18:00", place: "Hayden Hall, Room 358",
      blurb: "The new board, the plan for the year, and one lost pair of headphones.", issue: "fall-2026-3" },
    { id: "neurorave-demo", poster: "assets/img/posters/neurorave-demo.webp", title: "NeuroRave: the final demo", type: "demo", start: "2026-05-04T18:30", place: "NBS, Room 250",
      blurb: "Our first project team showed what it had built in about ten weeks: an EEG cap that picks the music. The poster still has the first date we announced, April 23.",
      link: "projects/neurorave.html", linkText: "How it works", issue: "spring-2026-11" },
    { id: "pinto", poster: "assets/img/posters/vivek-pinto.webp", title: "From the FDA to a brain–computer interface company", type: "talk", start: "2026-04-22T12:30", end: "2026-04-22T13:30", place: "Singh Center, Room 221",
      blurb: "Vivek Pinto spent ten years at the FDA before joining Precision Neuroscience. The talk was about how a neural device gets past the regulators and to patients.",
      speakers: [["Vivek Pinto", "Director of Medical Affairs, Precision Neuroscience"]], issue: "spring-2026-10" },
    { id: "neurohack-2026", poster: "assets/img/posters/global-neurohack-2026.webp", title: "Global NeuroHack 2026", type: "hackathon", start: "2026-04-10", end: "2026-04-12", place: "Frontier Tower, San Francisco",
      blurb: "Five of us entered the Science Corporation track, among teams from ten universities in three countries.",
      link: "projects/neurohack-game.html", linkText: "What we built", issue: "spring-2026-9" },
    { id: "journal-club-feb", title: "Journal club: deep brain stimulation without the wires", type: "journal club", start: "2026-02-11T17:00", end: "2026-02-11T19:00", place: "Singh Center, Room 313",
      blurb: "One paper, read together: nanoparticles that turn infrared light into heat, and switch on dopamine neurons that way.",
      link: "https://doi.org/10.1126/sciadv.ado4927", linkText: "The paper", issue: "spring-2026-2" }
  ],

  /* ---------- Neuro at Penn directory ----------
     Real centers and labs (descriptions written by students from each group's public site,
     December 2026). theme: interfaces | computation | modulation | cognition | disease | training */
  labs: [
    { name: "Center for Neuroengineering and Therapeutics", short: "CNT", kind: "Center", theme: "interfaces",
      who: "Penn Engineering × Perelman School of Medicine", url: "https://cnt.upenn.edu",
      text: "Builds and tests devices that restore brain and nervous-system function lost to disease or injury. Its stated aims: map the neural code, engineer new technology, and train the people who'll do both.",
      tags: ["Neural devices", "Epilepsy", "Translational"] },
    { name: "Litt Lab", short: "Litt", kind: "Lab", theme: "interfaces",
      who: "PI: Brian Litt, MD · SEAS + PSOM", url: "https://littlab.engineering.upenn.edu/",
      text: "A translational neuroengineering group centered on epilepsy, working with human intracranial recordings, brain–machine interfaces, network neuroscience and implantable devices.",
      tags: ["Epilepsy", "Intracranial EEG", "BMI"] },
    { name: "Richardson Lab", short: "Richardson", kind: "Lab", theme: "interfaces",
      who: "PI: Andrew Richardson · Neurosurgery", url: "https://www.med.upenn.edu/richardsonlab/",
      text: "Uses brain–machine interface technology to restore function after brain injury or disease, including work on sensory feedback and neuroprosthetic sensors.",
      tags: ["BMI", "Neuroprosthetics", "Sensory feedback"] },
    { name: "Cullen Lab", short: "Cullen", kind: "Lab", theme: "disease",
      who: "PI: D. Kacy Cullen · Neurosurgery", url: "https://www.med.upenn.edu/cullenlab/",
      text: "Studies the mechanisms of neural injury and engineers living, tissue-based therapies that help the nervous system regenerate and recover function.",
      tags: ["Tissue engineering", "Neurotrauma", "Regeneration"] },
    { name: "Kording Lab", short: "Kording", kind: "Lab", theme: "computation",
      who: "PI: Konrad Kording · Bioengineering + Neuroscience", url: "https://kordinglab.com/",
      text: "Builds computational tools for understanding brains and intelligent systems: causal inference, neural data analysis and machine learning, with a strong open-science streak.",
      tags: ["Causal inference", "ML", "Data analysis"] },
    { name: "Complex Systems Lab", short: "Bassett", kind: "Lab", theme: "computation",
      who: "PI: Dani S. Bassett · Bioengineering", url: "https://www.complexsystemsupenn.com/",
      text: "Applies network science and complex-systems thinking to the brain: how its wiring shapes thought, learning and behavior.",
      tags: ["Network neuroscience", "Complex systems"] },
    { name: "Computational Neuroscience Initiative", short: "CNI", kind: "Initiative", theme: "computation",
      who: "Cross-school · weekly lunch seminar", url: "https://cni.upenn.edu/",
      text: "Brings life scientists, physicists and engineers together to study the brain with quantitative methods. The weekly seminar is a low-stakes way to hear what Penn's theorists are thinking about.",
      tags: ["Theory", "Seminars", "Quantitative"] },
    { name: "brainSTIM Center", short: "brainSTIM", kind: "Center", theme: "modulation",
      who: "Perelman School of Medicine", url: "https://www.med.upenn.edu/brainstimcenter",
      text: "Penn's hub for brain stimulation, uniting neuroscientists, clinicians and engineers to study and treat the brain with tools like TMS and focused ultrasound.",
      tags: ["TMS", "Focused ultrasound", "Clinical trials"] },
    { name: "Gold Lab", short: "Gold", kind: "Lab", theme: "cognition",
      who: "PI: Joshua I. Gold · Neuroscience", url: "https://www.med.upenn.edu/goldlab/",
      text: "Investigates how the brain makes decisions and learns from uncertain evidence, combining psychophysics, electrophysiology, pupillometry and computational models.",
      tags: ["Decision-making", "Electrophysiology", "Modeling"] },
    { name: "MindCORE", short: "MindCORE", kind: "Center", theme: "cognition",
      who: "Arts & Sciences, with Wharton, SEAS & Penn Med", url: "https://mindcore.sas.upenn.edu",
      text: "Penn's hub for the integrative study of the mind and home of the Cognitive Science major. It runs a summer research fellowship, a public seminar series and mentorship programs open to undergraduates.",
      tags: ["Cognitive science", "Summer research", "Seminars"] },
    { name: "Center for Neurodegenerative Disease Research", short: "CNDR", kind: "Center", theme: "disease",
      who: "Director: Eddie Lee, MD, PhD · PSOM", url: "https://www.med.upenn.edu/cndr/",
      text: "Clinical and basic research into the causes of Alzheimer's, Parkinson's, ALS, frontotemporal degeneration and related diseases.",
      tags: ["Alzheimer's", "Parkinson's", "ALS"] },
    { name: "Center for Brain Injury and Repair", short: "CBIR", kind: "Center", theme: "disease",
      who: "Perelman School of Medicine", url: "https://www.med.upenn.edu/cbir/",
      text: "An interdisciplinary group studying how traumatic brain injury changes cells and circuits, with the goal of better care and recovery.",
      tags: ["TBI", "Neurotrauma"] },
    { name: "Translational Neuroscience Center", short: "PTNC", kind: "Center", theme: "disease",
      who: "Penn Medicine", url: "https://www.med.upenn.edu/ptnc/",
      text: "Works to turn neuroscience discoveries into prevention, diagnosis and treatment for neurological and psychiatric conditions.",
      tags: ["Translational", "Clinical neuroscience"] },
    { name: "Neuroscience Graduate Group", short: "NGG", kind: "Program", theme: "training",
      who: "Biomedical Graduate Studies", url: "https://www.med.upenn.edu/ngg/",
      text: "Penn's neuroscience PhD program. Worth knowing as an undergrad: NGG students are often the most approachable people in the labs you'll want to join.",
      tags: ["PhD", "Training"] }
  ]
};
