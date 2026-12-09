import type { CivicCategory, CivicReport, VerificationStatus } from "../types/civic";

export interface CategoryMeta {
  id: CivicCategory;
  label: string;
  shortLabel: string;
  description: string;
  exampleIssues: string;
}

export const CIVIC_CATEGORIES: CategoryMeta[] = [
  {
    id: "roads_footpaths",
    label: "Roads & Footpaths",
    shortLabel: "Roads",
    description:
      "Carriageway cave-ins, unpatched utility trenches, broken pedestrian kerbs, and missing tactile paving.",
    exampleIssues: "Potholes, sunken manholes, damaged footpaths",
  },
  {
    id: "water_drainage",
    label: "Water & Drainage",
    shortLabel: "Water & Drain",
    description:
      "Blocked stormwater drains, overflowing sewage lines, burst municipal mains, and chronic waterlogging.",
    exampleIssues: "Choked nalas, leaking supply pipes, open drain covers",
  },
  {
    id: "solid_waste",
    label: "Solid Waste & Sanitation",
    shortLabel: "Solid Waste",
    description:
      "Uncollected neighbourhood waste piles, overflowing community bins, and illegal construction debris dumping.",
    exampleIssues: "Debris dumping, uncollected garbage, blocked collection points",
  },
  {
    id: "streetlighting_electrical",
    label: "Streetlighting & Electrical",
    shortLabel: "Lighting",
    description:
      "Non-functional arterial streetlights, exposed junction boxes, and leaning or damaged utility poles.",
    exampleIssues: "Dark stretches, open feeder pillars, hanging cables",
  },
  {
    id: "public_transit_encroachment",
    label: "Public Transit & Encroachment",
    shortLabel: "Transit",
    description:
      "Obstructed bus bays, damaged commuter shelters, and commercial encroachment blocking pedestrian right-of-way.",
    exampleIssues: "Blocked bus stops, footpath obstruction, signage damage",
  },
  {
    id: "civic_infrastructure",
    label: "Civic Infrastructure",
    shortLabel: "Infrastructure",
    description:
      "Unsafe public park boundaries, damaged school zone crossings, and deteriorating municipal facilities.",
    exampleIssues: "Broken railings, faded zebra crossings, public toilet disrepair",
  },
];

export const CATEGORY_LABELS: Record<CivicCategory, string> = Object.fromEntries(
  CIVIC_CATEGORIES.map((c) => [c.id, c.label]),
) as Record<CivicCategory, string>;

export const STATUS_LABELS: Record<VerificationStatus, string> = {
  verified: "Verified",
  needs_evidence: "Needs Evidence",
  pending_review: "Pending Review",
  flagged: "Flagged",
};

export const INDIAN_STATES: string[] = [
  "Andhra Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu & Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Tamil Nadu",
  "Telangana",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];

/**
 * Clearly labelled illustrative demo records for Phase 01 UI verification.
 * These are NOT live citizen submissions or real public statistics.
 */
export const DEMO_REPORTS: CivicReport[] = [
  {
    id: "cb-2026-0412",
    referenceCode: "CB-2026-0412",
    title: "Collapsed stormwater drain slab near Indiranagar 100 Ft Rd",
    description:
      "Two concrete slabs covering the roadside stormwater drain have caved in opposite the metro pillar 42 bus bay. Pedestrians are forced onto the carriageway during evening peak hours.",
    category: "water_drainage",
    location: {
      state: "Karnataka",
      city: "Bengaluru",
      locality: "Indiranagar, 100 Feet Road",
    },
    observationDate: "2026-12-06",
    submittedAt: "2026-12-06T14:22:00+05:30",
    evidence: {
      filename: "indiranagar-drain-slab-demo.jpg",
      capturedContext: "Daylight photograph showing broken concrete slab over open drain.",
      mimeType: "image/jpeg",
      hasPhoto: true,
    },
    extracted: {
      summary:
        "Structural failure of two precast stormwater drain slabs creating an exposed 1.2m pedestrian hazard adjacent to Metro Pillar 42.",
      category: "water_drainage",
      severity: "High",
      affectedAsset: "Stormwater drain cover slab",
      landmarks: ["Metro Pillar 42", "100 Feet Road Bus Bay"],
      recommendedDepartment: "BBMP Storm Water Drain (SWD) Division",
    },
    verification: {
      status: "verified",
      completenessScore: 92,
      missingFields: [],
      consistencyNotes: [
        "Locality and landmark ('Metro Pillar 42') align with Indiranagar corridor.",
        "Observation date is within 48 hours of submission.",
        "Visual evidence confirms open drain hazard.",
      ],
      recommendedNextSteps: [
        "Dispatch ward-level SWD maintenance crew for temporary barricading.",
        "Schedule precast slab replacement within 72 hours.",
      ],
    },
    timeline: [
      {
        timestamp: "2026-12-06T14:22:00+05:30",
        actor: "Citizen Submission",
        action: "Report & photograph uploaded",
      },
      {
        timestamp: "2026-12-06T14:22:08+05:30",
        actor: "Gemini Extraction (Demo)",
        action: "Structured fields & department routing extracted",
      },
      {
        timestamp: "2026-12-06T14:22:09+05:30",
        actor: "Verification Engine (Demo)",
        action: "Marked Verified (92% completeness)",
      },
    ],
    isDemoRecord: true,
  },
  {
    id: "cb-2026-0419",
    referenceCode: "CB-2026-0419",
    title: "Exposed electrical feeder pillar outside Dadar West station exit",
    description:
      "The metal door of the roadside electrical feeder box is missing near the Kabutar Khana bus stop. Live terminal blocks are exposed at ankle height.",
    category: "streetlighting_electrical",
    location: {
      state: "Maharashtra",
      city: "Mumbai",
      locality: "Dadar West, Ranade Road",
    },
    observationDate: "2026-12-07",
    submittedAt: "2026-12-07T09:40:00+05:30",
    evidence: {
      filename: "dadar-feeder-pillar-demo.webp",
      capturedContext: "Close-range image of open distribution box without protective door.",
      mimeType: "image/webp",
      hasPhoto: true,
    },
    extracted: {
      summary:
        "Unshielded low-tension electrical feeder pillar with missing enclosure door near high-footfall transit exit.",
      category: "streetlighting_electrical",
      severity: "Critical",
      affectedAsset: "Streetlight & LT feeder pillar",
      landmarks: ["Dadar West Station Exit", "Kabutar Khana Bus Stop"],
      recommendedDepartment: "BEST Electric Supply / BMC Ward G-North",
    },
    verification: {
      status: "verified",
      completenessScore: 95,
      missingFields: [],
      consistencyNotes: [
        "Critical safety hazard corroborated by photo evidence.",
        "Specific landmark and street name provided.",
      ],
      recommendedNextSteps: [
        "Escalate immediately to BEST emergency fault unit.",
        "Install temporary insulated barrier until door replacement.",
      ],
    },
    timeline: [
      {
        timestamp: "2026-12-07T09:40:00+05:30",
        actor: "Citizen Submission",
        action: "Report & photograph uploaded",
      },
      {
        timestamp: "2026-12-07T09:40:11+05:30",
        actor: "Verification Engine (Demo)",
        action: "Marked Verified — Priority Safety Flag",
      },
    ],
    isDemoRecord: true,
  },
  {
    id: "cb-2026-0425",
    referenceCode: "CB-2026-0425",
    title: "Unpatched utility trench across lane near Kothrud Depot",
    description:
      "Road was dug up last week for cable laying and filled loosely with gravel. Two-wheelers are skidding at the turn.",
    category: "roads_footpaths",
    location: {
      state: "Maharashtra",
      city: "Pune",
      locality: "Kothrud, Paud Road",
    },
    observationDate: "2026-12-05",
    submittedAt: "2026-12-07T18:10:00+05:30",
    evidence: {
      filename: "no-photo-provided",
      capturedContext: "No photograph attached to initial citizen report.",
      mimeType: "none",
      hasPhoto: false,
    },
    extracted: {
      summary:
        "Unrestored utility excavation trench filled with loose gravel causing traction hazard for two-wheelers.",
      category: "roads_footpaths",
      severity: "Moderate",
      affectedAsset: "Asphalt carriageway",
      landmarks: ["Kothrud Depot"],
      recommendedDepartment: "PMC Road Department (Ward Office)",
    },
    verification: {
      status: "needs_evidence",
      completenessScore: 64,
      missingFields: [
        "Photographic evidence of trench dimensions and surface condition",
        "Exact cross-street or pole number near Kothrud Depot",
      ],
      consistencyNotes: [
        "Text description is clear, but lacks visual confirmation of trench depth/width.",
      ],
      recommendedNextSteps: [
        "Request follow-up daytime photograph from reporter.",
        "Cross-check active utility trenching permits on Paud Road.",
      ],
    },
    timeline: [
      {
        timestamp: "2026-12-07T18:10:00+05:30",
        actor: "Citizen Submission",
        action: "Text-only report submitted",
      },
      {
        timestamp: "2026-12-07T18:10:07+05:30",
        actor: "Verification Engine (Demo)",
        action: "Marked Needs Evidence (64% completeness)",
        note: "Missing photograph and exact cross-street identifier.",
      },
    ],
    isDemoRecord: true,
  },
  {
    id: "cb-2026-0431",
    referenceCode: "CB-2026-0431",
    title: "Construction debris dumped beside T. Nagar pedestrian walkway",
    description:
      "Roughly two tractor loads of broken concrete and tile rubble have been dumped along the newly laid footpath behind Panagal Park.",
    category: "solid_waste",
    location: {
      state: "Tamil Nadu",
      city: "Chennai",
      locality: "T. Nagar, Panagal Park",
    },
    observationDate: "2026-12-08",
    submittedAt: "2026-12-08T11:05:00+05:30",
    evidence: {
      filename: "tnagar-debris-demo.png",
      capturedContext: "Photograph showing C&D rubble obstructing pedestrian paving.",
      mimeType: "image/png",
      hasPhoto: true,
    },
    extracted: {
      summary:
        "Unauthorized construction and demolition (C&D) waste obstructing pedestrian footpath near Panagal Park.",
      category: "solid_waste",
      severity: "Moderate",
      affectedAsset: "Pedestrian footpath & kerb",
      landmarks: ["Panagal Park"],
      recommendedDepartment: "Greater Chennai Corporation — Solid Waste Management",
    },
    verification: {
      status: "pending_review",
      completenessScore: 84,
      missingFields: [
        "Direction / side of Panagal Park perimeter road",
      ],
      consistencyNotes: [
        "Image confirms C&D waste rather than household organic waste.",
      ],
      recommendedNextSteps: [
        "Assign C&D debris clearance vehicle to Zone 10.",
        "Confirm exact perimeter street during ward inspection.",
      ],
    },
    timeline: [
      {
        timestamp: "2026-12-08T11:05:00+05:30",
        actor: "Citizen Submission",
        action: "Report & photograph uploaded",
      },
      {
        timestamp: "2026-12-08T11:05:09+05:30",
        actor: "Verification Engine (Demo)",
        action: "Queued for ward review (84% completeness)",
      },
    ],
    isDemoRecord: true,
  },
  {
    id: "cb-2026-0438",
    referenceCode: "CB-2026-0438",
    title: "Damaged bus shelter roof & missing route signage in Lajpat Nagar",
    description:
      "Corrugated metal sheet on the DTC bus shelter is partially detached and hanging over the waiting bench.",
    category: "public_transit_encroachment",
    location: {
      state: "Delhi",
      city: "New Delhi",
      locality: "Lajpat Nagar II, Ring Road",
    },
    observationDate: "2026-12-08",
    submittedAt: "2026-12-08T16:45:00+05:30",
    evidence: {
      filename: "lajpat-shelter-demo.jpg",
      capturedContext: "Wide shot of bus queue shelter showing detached roof panel.",
      mimeType: "image/jpeg",
      hasPhoto: true,
    },
    extracted: {
      summary:
        "Detached roof panel on Ring Road bus queue shelter posing overhead hazard to waiting commuters.",
      category: "public_transit_encroachment",
      severity: "High",
      affectedAsset: "Bus Queue Shelter (BQS)",
      landmarks: ["Lajpat Nagar II", "Ring Road"],
      recommendedDepartment: "Delhi Transport Infrastructure Development Corp (DTIDC)",
    },
    verification: {
      status: "verified",
      completenessScore: 89,
      missingFields: [],
      consistencyNotes: [
        "Location and transit asset type verified against image.",
      ],
      recommendedNextSteps: [
        "Notify DTIDC structural maintenance contractor.",
        "Secure loose roof sheet before high-wind conditions.",
      ],
    },
    timeline: [
      {
        timestamp: "2026-12-08T16:45:00+05:30",
        actor: "Citizen Submission",
        action: "Report & photograph uploaded",
      },
      {
        timestamp: "2026-12-08T16:45:10+05:30",
        actor: "Verification Engine (Demo)",
        action: "Marked Verified (89% completeness)",
      },
    ],
    isDemoRecord: true,
  },
  {
    id: "cb-2026-0444",
    referenceCode: "CB-2026-0444",
    title: "Broken school-zone pedestrian railing in Jubilee Hills",
    description:
      "Guardrail separating the footpath from main traffic near Road No. 36 junction is bent and detached from its base anchor.",
    category: "civic_infrastructure",
    location: {
      state: "Telangana",
      city: "Hyderabad",
      locality: "Jubilee Hills, Road No. 36",
    },
    observationDate: "2026-12-04",
    submittedAt: "2026-12-08T19:15:00+05:30",
    evidence: {
      filename: "jubilee-railing-demo.jpg",
      capturedContext: "Photo appears blurry and taken from inside a moving vehicle.",
      mimeType: "image/jpeg",
      hasPhoto: true,
    },
    extracted: {
      summary:
        "Damaged pedestrian guardrail along Road No. 36 junction.",
      category: "civic_infrastructure",
      severity: "Moderate",
      affectedAsset: "Pedestrian safety railing",
      landmarks: ["Road No. 36 Junction"],
      recommendedDepartment: "GHMC Engineering Wing",
    },
    verification: {
      status: "flagged",
      completenessScore: 52,
      missingFields: [
        "Clear, stationary photograph showing anchor damage",
        "Nearest building or junction quadrant",
      ],
      consistencyNotes: [
        "Image blur prevents reliable verification of structural detachment.",
        "4-day gap between observation and submission.",
      ],
      recommendedNextSteps: [
        "Request clearer stationary photo from citizen.",
        "Hold escalation until exact junction quadrant is confirmed.",
      ],
    },
    timeline: [
      {
        timestamp: "2026-12-08T19:15:00+05:30",
        actor: "Citizen Submission",
        action: "Report & photograph uploaded",
      },
      {
        timestamp: "2026-12-08T19:15:14+05:30",
        actor: "Verification Engine (Demo)",
        action: "Flagged for low evidence clarity (52% completeness)",
      },
    ],
    isDemoRecord: true,
  },
];
