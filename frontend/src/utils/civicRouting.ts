import type { AnalysisCategory } from "../types/civic";

export interface MunicipalRoute {
  authorityName: string;
  departmentName: string;
  portalName: string;
  portalUrl: string;
  publicEmail: string | null;
  publicHelpline: string | null;
  coverageNote: string;
}

type CategoryKey = AnalysisCategory | "infrastructure";

const VVMC_DEPARTMENTS: Record<CategoryKey, string> = {
  roads: "VVMC Public Works & Roads Department",
  sanitation: "VVMC Solid Waste Management & Sanitation Department",
  water: "VVMC Water Supply & Drainage Division",
  electricity: "VVMC Streetlight & Electrical Maintenance Cell",
  public_safety: "VVMC Vigilance & Public Safety Cell",
  public_infrastructure: "VVMC Town Planning & Civic Infrastructure Wing",
  infrastructure: "VVMC Town Planning & Civic Infrastructure Wing",
  other: "VVMC Central Citizen Grievance Cell",
};

const BMC_DEPARTMENTS: Record<CategoryKey, string> = {
  roads: "BMC Roads & Traffic Department",
  sanitation: "BMC Solid Waste Management (SWM) Department",
  water: "BMC Hydraulic Engineer & Storm Water Drains (SWD)",
  electricity: "BEST Electric Supply / BMC Streetlighting Cell",
  public_safety: "BMC Disaster Management & Ward Safety Cell",
  public_infrastructure: "BMC Building & Civic Infrastructure Maintenance",
  infrastructure: "BMC Building & Civic Infrastructure Maintenance",
  other: "BMC Central Grievance Redressal Cell",
};

const GENERIC_DEPARTMENTS: Record<CategoryKey, string> = {
  roads: "Municipal Roads & Public Works Department",
  sanitation: "Municipal Solid Waste & Sanitation Wing",
  water: "Municipal Water Supply & Drainage Division",
  electricity: "Municipal Streetlighting & Electrical Utility",
  public_safety: "Municipal Civic Safety & Enforcement Cell",
  public_infrastructure: "Municipal Civic Infrastructure & Engineering Wing",
  infrastructure: "Municipal Civic Infrastructure & Engineering Wing",
  other: "State / Municipal Public Grievance Cell",
};

const CITY_PORTALS: Array<{
  keywords: string[];
  authorityName: string;
  portalName: string;
  portalUrl: string;
  publicHelpline: string | null;
  departments?: Record<CategoryKey, string>;
}> = [
  {
    keywords: ["vasai", "virar", "nalasopara", "nallasopara", "naigaon", "vvmc"],
    authorityName: "Vasai-Virar City Municipal Corporation (VVMC)",
    portalName: "VVMC Online CRM Grievance Portal",
    portalUrl: "https://onlinevvcmc.in/CRM/",
    publicHelpline: "VVMC Toll-Free / CRM Desk",
    departments: VVMC_DEPARTMENTS,
  },
  {
    keywords: ["mumbai", "dadar", "bandra", "andheri", "borivali", "bmc"],
    authorityName: "Brihanmumbai Municipal Corporation (BMC)",
    portalName: "BMC Citizen Portal",
    portalUrl: "https://portal.mcgm.gov.in/",
    publicHelpline: "1916 (BMC Helpline)",
    departments: BMC_DEPARTMENTS,
  },
  {
    keywords: ["bengaluru", "bangalore", "indiranagar", "koramangala", "bbmp"],
    authorityName: "Bruhat Bengaluru Mahanagara Palike (BBMP)",
    portalName: "BBMP Official Portal",
    portalUrl: "https://bbmp.gov.in/",
    publicHelpline: "1533 (BBMP Sahaya)",
  },
  {
    keywords: ["pune", "kothrud", "shivajinagar", "pmc"],
    authorityName: "Pune Municipal Corporation (PMC)",
    portalName: "PMC Official Portal",
    portalUrl: "https://pmc.gov.in/",
    publicHelpline: "1800-1030-222",
  },
  {
    keywords: ["delhi", "new delhi", "lajpat", "mcd", "ndmc"],
    authorityName: "Municipal Corporation of Delhi (MCD)",
    portalName: "MCD Unified Portal",
    portalUrl: "https://mcdonline.nic.in/",
    publicHelpline: "155305",
  },
  {
    keywords: ["chennai", "t. nagar", "adyar", "gcc"],
    authorityName: "Greater Chennai Corporation (GCC)",
    portalName: "GCC Official Portal",
    portalUrl: "https://chennaicorporation.gov.in/",
    publicHelpline: "1913",
  },
  {
    keywords: ["hyderabad", "jubilee hills", "banjara", "ghmc"],
    authorityName: "Greater Hyderabad Municipal Corporation (GHMC)",
    portalName: "GHMC Official Portal",
    portalUrl: "https://www.ghmc.gov.in/",
    publicHelpline: "040-21111111",
  },
];

export function resolveMunicipalRoute(
  category: CategoryKey,
  city?: string | null,
  locality?: string | null,
  state?: string | null,
): MunicipalRoute {
  const geoHaystack = [city, locality, state]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  for (const entry of CITY_PORTALS) {
    if (entry.keywords.some((kw) => geoHaystack.includes(kw))) {
      const deptMap = entry.departments ?? GENERIC_DEPARTMENTS;
      return {
        authorityName: entry.authorityName,
        departmentName: deptMap[category] ?? deptMap.other,
        portalName: entry.portalName,
        portalUrl: entry.portalUrl,
        publicEmail: null,
        publicHelpline: entry.publicHelpline,
        coverageNote: `Matched to ${entry.authorityName} based on submitted city/locality.`,
      };
    }
  }

  const locationLabel = [city, state].filter(Boolean).join(", ");
  return {
    authorityName: locationLabel
      ? `Local Municipal Authority (${locationLabel}) / CPGRAMS`
      : "Centralized Public Grievance Redress & Monitoring System (CPGRAMS)",
    departmentName: GENERIC_DEPARTMENTS[category] ?? GENERIC_DEPARTMENTS.other,
    portalName: "CPGRAMS National Grievance Portal",
    portalUrl: "https://pgportal.gov.in/",
    publicEmail: null,
    publicHelpline: null,
    coverageNote:
      "Using India-wide CPGRAMS fallback portal; verify your local municipal ward portal before submission.",
  };
}
