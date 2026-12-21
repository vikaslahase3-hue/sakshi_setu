import { db } from "@/db";
import { users, requests } from "@/db/schema";
import { eq } from "drizzle-orm";
import type { Witness, UpdateEntry, WitnessGroup } from "@/lib/format";

const COURT_OFFICERS = [
  { code: "CO-KHG-01", name: "श्री. अनिल वि. देशमुख", designation: "न्यायालय अधिकारी क्र. १" },
  { code: "CO-KHG-02", name: "सौ. स्वाती आ. कुलकर्णी", designation: "न्यायालय अधिकारी क्र. २" },
  { code: "CO-KHG-03", name: "श्री. रमेश क. पवार", designation: "न्यायालय अधिकारी क्र. ३" },
  { code: "CO-KHG-04", name: "श्री. सचिन एस. जाधव", designation: "न्यायालय अधिकारी क्र. ४" },
  { code: "CO-KHG-05", name: "सौ. पूर्णिमा डी. ठाकरे", designation: "न्यायालय अधिकारी क्र. ५" },
  { code: "CO-KHG-06", name: "श्री. महेश ब. वानखेडे", designation: "न्यायालय अधिकारी क्र. ६" },
  { code: "CO-KHG-07", name: "श्री. विजय एन. सोनवणे", designation: "न्यायालय अधिकारी क्र. ७" },
  { code: "CO-KHG-08", name: "सौ. अर्चना ज. पाटील", designation: "न्यायालय अधिकारी क्र. ८" },
];

const POLICE_OFFICERS = [
  {
    code: "SDPO-KHG",
    name: "श्री. विजयकुमार एस. चौहान",
    designation: "एसडीपीओ, खामगाव (पोलीस निरीक्षक)",
  },
];

function iso(offsetDays: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  const p = (v: number) => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function stamp(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString();
}

let wseq = 0;
function w(group: WitnessGroup, name: string, mobile = "", metOn = "", status: Witness["status"] = "pending"): Witness {
  wseq += 1;
  return { id: `w${wseq}`, group, name, mobile, metOn, status };
}

type SeedInput = {
  officer: number;
  court: string;
  caseType: string;
  crNo: string;
  ccNo: string;
  sections: string;
  complainant: string;
  accused: string;
  date: number;
  time: string;
  query: string;
  witnesses: Witness[];
  status?: string;
  police?: Partial<{ escortOfficer: string; vehicleNo: string; departureTime: string; policeRemarks: string }>;
  updates?: UpdateEntry[];
};

const SEEDS: SeedInput[] = [
  {
    officer: 1,
    court: "न्यायालय न्यायाधीश (मजल), खामगाव",
    caseType: "गुन्हा दाखल — सरकारी पक्ष",
    crNo: "क्र. ४२/२५",
    ccNo: "म.स. ११८/२०२५",
    sections: "कलम ३०२, ३४ भा.द.वि.",
    complainant: "श्री. बाळासाहेब ग. चव्हाण",
    accused: "१. संदीप उद. भोसले  २. राजू नि. मोरे  ३. अज्ञात ४ व्यक्ती",
    date: 2,
    time: "१०:३०",
    query:
      "प्र.क्र. क.र. ४२/२५ अंतर्गत दिनांक आजच्या तारखेनंतर दुसऱ्या दिवशी न्यायालयात सरकारी पक्षाचा साक्षीदार तपास सुरू आहे. याप्रकरणातील साक्षीदार श्री. बाळासाहेब ग. चव्हाण यांना न्यायालयात उपस्थित राहणे आवश्यक असल्याने त्यांना थाण्यात बोलावून सोबत वाहनात न्यायालयापर्यंत आणण्याची व्यवस्था करावी. साक्षीदार ग्रामीण भागातील असल्याने त्यांना आधीच कळवणे आवश्यक आहे. दिवसभर न्यायालयात उपस्थित राहणे असल्याने जेवणाची व्यवस्थाही करावी.",
    witnesses: [
      w("all", "श्री. बाळासाहेब ग. चव्हाण", "९८२२०१४५६७", iso(-6), "notified"),
      w("all", "श्री. दिलीप काशीनाथ शिंदे", "९७६५४३२१०९", iso(-5), "notified"),
      w("all", "श्री. सुरेश विठ्ठल राऊत", "९९२२७७८८९०", iso(-4)),
      w("all", "पंच श्री. गणपत मारुती कोल्हे", "९१३०४५६७८९", iso(-4)),
      w("all", "पंच श्री. रामचंद्र सोनवणे", "९८९०१२३४५६", iso(-3)),
      w("court", "श्री. बाळासाहेब ग. चव्हाण", "९८२२०१४५६७"),
      w("court", "श्री. दिलीप काशीनाथ शिंदे", "९७६५४३२१०९"),
      w("notusable", "श्री. सुरेश विठ्ठल राऊत"),
    ],
    status: "acknowledged",
    police: {
      escortOfficer: "पोलीस हवालदार संदीप गायकवाड",
      vehicleNo: "म.हा. २७ सी-१४५६",
      departureTime: "०९:१५",
      policeRemarks: "साक्षीदारांना दिनांक आधीच फोनवर कळवण्यात आले आहे.",
    },
    updates: [
      { at: stamp(-1), by: "श्री. विजयकुमार एस. चौहान", role: "police", text: "निवेदन प्राप्त झाले. साक्षीदार तपास सुरू." },
    ],
  },
  {
    officer: 4,
    court: "अतिरिक्त सत्र न्यायालय, खामगाव",
    caseType: "जामीन अर्ज",
    crNo: "क्र. १९/२५",
    ccNo: "म.स. ७४/२०२५",
    sections: "कलम ४९८ (क), ३२३, ५०६ भा.द.वि.",
    complainant: "सौ. मंगला बाबूराव शिंदे",
    accused: "आरोपी अमोल बाबूराव शिंदे",
    date: 0,
    time: "११:००",
    query:
      "आजच्या दिवशी न्यायालयात जामीन अर्जावरील तपास आहे. या प्रकरणातील साक्षीदार सौ. मंगला बाबूराव शिंदे यांना आज न्यायालयात उपस्थित राहणे अत्यंत आवश्यक आहे. त्यांना थाण्यातून नियोजित वेळेपूर्वी रवाना करावे आणि न्यायालयात सुरक्षित पोहोचवावे. साक्षीदार घरच्या एकटी असल्याने परतीची व्यवस्थाही करावी.",
    witnesses: [
      w("all", "सौ. मंगला बाबूराव शिंदे", "९८६०११२२३३", iso(-2), "notified"),
      w("all", "श्री. किशोर मोहन जाधव", "९७६०११२२३३", iso(-2)),
      w("all", "सौ. वैशाली रमेश पाटील", "९८२२११४४५५", iso(-1)),
      w("court", "सौ. मंगला बाबूराव शिंदे", "९८६०११२२३३"),
      w("court", "सौ. वैशाली रमेश पाटील", "९८२२११४४५५"),
      w("notusable", "श्री. किशोर मोहन जाधव"),
    ],
    status: "assigned",
    police: {
      escortOfficer: "पोलीस हवालदार नितीन बागुल",
      vehicleNo: "म.हा. २७ सी-०९८२",
      departureTime: "०९:४५",
      policeRemarks: "दोन्ही साक्षीदारांना थाण्यात बोलावले आहे.",
    },
    updates: [
      { at: stamp(0), by: "श्री. विजयकुमार एस. चौहान", role: "police", text: "नेमणूक झाली — हवालदार नितीन बागुल, वाहन म.हा. २७ सी-०९८२." },
    ],
  },
  {
    officer: 2,
    court: "न्यायालय न्यायाधीश (मजल), खामगाव",
    caseType: "गुन्हा दाखल — तपास",
    crNo: "क्र. ८७/२५",
    ccNo: "म.स. २०३/२०२५",
    sections: "कलम ३७६, ३५४ भा.द.वि.",
    complainant: "सौ. अर्चना सुरेश कोल्हे",
    accused: "आरोपी विजय उद. मोरे",
    date: 1,
    time: "१०:००",
    query:
      "उद्याच्या दिवशी न्यायालयात गुन्हाचा तपास सुरू आहे. या प्रकरणातील मुख्य साक्षीदार सौ. अर्चना सुरेश कोल्हे यांना न्यायालयात उपस्थित राहणे आवश्यक आहे. साक्षीदार मानसिकदृष्ट्या भीत असल्याने त्यांना पोलीस संरक्षणाखाली न्यायालयापर्यंत नेणे आवश्यक आहे. त्यांच्या वडिलांनाही सोबत घेऊन जाण्याची परवानगी आहे.",
    witnesses: [
      w("all", "सौ. अर्चना सुरेश कोल्हे", "९८२२५५६६७७", iso(-3), "notified"),
      w("all", "श्री. सुरेश तात्या कोल्हे", "९८२२५५६६७८", iso(-3), "notified"),
      w("all", "सौ. जानकी बाळू शिंदे", "९९२२३३४४५५", iso(-2)),
      w("court", "सौ. अर्चना सुरेश कोल्हे", "९८२२५५६६७७"),
      w("court", "सौ. जानकी बाळू शिंदे", "९९२२३३४४५५"),
      w("notusable", "श्री. सुरेश तात्या कोल्हे"),
    ],
    status: "acknowledged",
    police: { policeRemarks: "साक्षीदारांना आजच फोनवर कळवण्यात आले." },
    updates: [
      { at: stamp(0), by: "श्री. विजयकुमार एस. चौहान", role: "police", text: "निवेदन स्वीकृत. उद्या सकाळी ०८:४५ रोजी रवानगी." },
    ],
  },
  {
    officer: 5,
    court: "जिल्हा न्यायालय, खामगाव",
    caseType: "गुन्हा दाखल — तपास",
    crNo: "क्र. १५/२५",
    ccNo: "म.स. ३९/२०२५",
    sections: "कलम ३०६, ११४ भा.द.वि.",
    complainant: "श्री. प्रकाश गणपत वानखेडे",
    accused: "आरोपी सौ. सुनंदा प्रकाश वानखेडे",
    date: 7,
    time: "१०:३०",
    query:
      "सात दिवसांनी न्यायालयात साक्षीदार तपास आहे. या प्रकरणातील पंच साक्षीदारांना न्यायालयात उपस्थित राहण्यासाठी आधीच कळवावे व त्यांची नावे, मोबाईल क्रमांक यादीत दिलेली आहेत. साक्षीदार बाहेरच्या जिल्ह्यातून येणार आहेत, त्यामुळे रवानगीची वेळ आधी ठरवावी.",
    witnesses: [
      w("all", "श्री. प्रकाश गणपत वानखेडे", "९८२२११९९८८", iso(-1)),
      w("all", "पंच श्री. हरीश नारायण पाटील", "९७६५११९९८८", iso(-1)),
      w("all", "पंच श्री. मधुकर शेखर जाधव", "९९२२४४५५६६", iso(-1)),
      w("all", "सौ. विनोदिनी प्रकाश वानखेडे", "९८२२७७८८९९", iso(0)),
      w("court", "पंच श्री. हरीश नारायण पाटील", "९७६५११९९८८"),
      w("court", "पंच श्री. मधुकर शेखर जाधव", "९९२२४४५५६६"),
      w("notusable", "सौ. विनोदिनी प्रकाश वानखेडे"),
    ],
    status: "pending",
  },
  {
    officer: 6,
    court: "न्यायालय न्यायाधीश (मजल), खामगाव",
    caseType: "गुन्हा दाखल — सरकारी पक्ष",
    crNo: "क्र. ६३/२५",
    ccNo: "म.स. १५६/२०२५",
    sections: "कलम ३०२, १२० (ब) भा.द.वि.",
    complainant: "श्री. गोविंद रामचंद्र सोनवणे",
    accused: "१. आरोपी महेश उद. भोसले  २. आरोपी अज्ञात ३ व्यक्ती",
    date: 15,
    time: "१०:३०",
    query:
      "पंधरा दिवसांनी न्यायालयात महत्त्वाचा साक्षीदार तपास आहे. या प्रकरणातील सर्व साक्षीदार व पंच यांची यादी खाली दिलेली आहे. त्यांना न्यायालयात उपस्थित राहण्यासाठी आवश्यक सूचना देण्यात याव्यात. काही साक्षीदार बाहेरच्या राज्यात असल्याने त्यांना आधीच पत्र द्वारे कळवावे.",
    witnesses: [
      w("all", "श्री. गोविंद रामचंद्र सोनवणे", "९८२२३३४४५५"),
      w("all", "श्री. अशोक विठ्ठल चव्हाण", "९७६५३३४४५५"),
      w("all", "पंच श्री. दत्तात्रय शिंदे", "९९२२११२२३३"),
      w("all", "सौ. शांता बाळासाहेब चव्हाण", "९८२२५५४४३३"),
      w("court", "श्री. गोविंद रामचंद्र सोनवणे", "९८२२३३४४५५"),
      w("court", "पंच श्री. दत्तात्रय शिंदे", "९९२२११२२३३"),
      w("notusable", "श्री. अशोक विठ्ठल चव्हाण"),
    ],
    status: "pending",
  },
  {
    officer: 3,
    court: "न्यायालय न्यायाधीश (मजल), खामगाव",
    caseType: "गुन्हा दाखल — तपास",
    crNo: "क्र. ९१/२५",
    ccNo: "म.स. २१०/२०२५",
    sections: "कलम ३७९, ४२० भा.द.वि.",
    complainant: "श्री. नानाजी धोंडो पाटील",
    accused: "आरोपी शेखर अशोक जाधव",
    date: 3,
    time: "१२:००",
    query:
      "तीन दिवसांनी न्यायालयात तपास आहे. या प्रकरणातील साक्षीदार श्री. नानाजी धोंडो पाटील यांना न्यायालयात उपस्थित राहणे आवश्यक आहे. त्यांना फसवणूक झालेल्या दस्तऐवज सोबत आणण्याची सूचना दिली आहे. थाण्यातून एक हवालदार त्यांना सोबत न्यायालयापर्यंत नेऊन आणेल.",
    witnesses: [
      w("all", "श्री. नानाजी धोंडो पाटील", "९८२२६६७७८८", iso(-4), "notified"),
      w("all", "श्री. वसंत गोपाळ शिंदे", "९७६५६६७७८८", iso(-4)),
      w("court", "श्री. नानाजी धोंडो पाटील", "९८२२६६७७८८"),
      w("notusable", "श्री. वसंत गोपाळ शिंदे"),
    ],
    status: "pending",
  },
  {
    officer: 7,
    court: "अतिरिक्त सत्र न्यायालय, खामगाव",
    caseType: "सरकारी पक्ष — साक्ष",
    crNo: "क्र. ०८/२५",
    ccNo: "म.स. ५१/२०२५",
    sections: "कलम ३०४ (अ), ३४ भा.द.वि.",
    complainant: "श्री. दत्तात्रय सामाधान भोसले",
    accused: "आरोपी रमेश बाळू मोरे",
    date: -2,
    time: "१०:३०",
    query:
      "या प्रकरणातील साक्षीदारांना न्यायालयात उपस्थित करण्यात आले. तारखेच्या न्यायालयात तीन साक्षीदार उपस्थित झाले व साक्ष नोंदवण्यात आली. प्रकरण पुढील तारखेसाठी स्थगित.",
    witnesses: [
      w("all", "श्री. दत्तात्रय सामाधान भोसले", "९८२२९९८८७७", iso(-9), "present"),
      w("all", "श्री. बालासाहेब कोल्हे", "९७६५९९८८७७", iso(-9), "present"),
      w("all", "सौ. जया रमेश मोरे", "९९२२९९८८७७", iso(-8), "absent"),
      w("court", "श्री. दत्तात्रय सामाधान भोसले", "९८२२९९८८७७"),
      w("court", "श्री. बालासाहेब कोल्हे", "९७६५९९८८७७"),
      w("notusable", "सौ. जया रमेश मोरे"),
    ],
    status: "completed",
    police: {
      escortOfficer: "पोलीस हवालदार संदीप गायकवाड",
      vehicleNo: "म.हा. २७ सी-१४५६",
      departureTime: "०९:३०",
      policeRemarks: "तीन पैकी दोन साक्षीदार उपस्थित; एक साक्षीदार अनुपस्थित.",
    },
    updates: [
      { at: stamp(-2), by: "श्री. विजयकुमार एस. चौहान", role: "police", text: "साक्षीदार न्यायालयात उपस्थित करण्यात आले. काम पूर्ण." },
    ],
  },
  {
    officer: 8,
    court: "न्यायालय न्यायाधीश (मजल), खामगाव",
    caseType: "गुन्हा दाखल — तपास",
    crNo: "क्र. ७६/२५",
    ccNo: "म.स. १८८/२०२५",
    sections: "कलम ३२४, ५०६ भा.द.वि.",
    complainant: "श्री. संतोष मारुती कोल्हे",
    accused: "आरोपी प्रकाश नारायण शिंदे",
    date: 10,
    time: "११:३०",
    query:
      "दहा दिवसांनी न्यायालयात साक्षीदार तपास आहे. या प्रकरणातील साक्षीदारांना न्यायालयात उपस्थित राहण्यासाठी आवश्यक सूचना द्याव्यात. साक्षीदार श्री. संतोष मारुती कोल्हे यांना थाण्यात बोलावून तपासासाठी पुढील आठवड्यात उपस्थित करणे आवश्यक आहे.",
    witnesses: [
      w("all", "श्री. संतोष मारुती कोल्हे", "९८२२४४५५६६"),
      w("all", "श्री. अनिल शेखर जाधव", "९७६५४४५५६६"),
      w("all", "सौ. सुनीता बालासाहेब पाटील", "९९२२४४५५७७"),
      w("court", "श्री. संतोष मारुती कोल्हे", "९८२२४४५५६६"),
      w("court", "सौ. सुनीता बालासाहेब पाटील", "९९२२४४५५७७"),
      w("notusable", "श्री. अनिल शेखर जाधव"),
    ],
    status: "pending",
  },
];

/** Idempotent: creates officers + sample requisitions only when the tables are empty. */
export async function ensureSeed(): Promise<void> {
  const existing = await db.select({ id: users.id }).from(users).limit(1);
  if (existing.length > 0) return;

  const inserted = await db
    .insert(users)
    .values([
      ...COURT_OFFICERS.map((o) => ({ ...o, role: "court", station: "खामगाव", pin: "1234" })),
      ...POLICE_OFFICERS.map((o) => ({ ...o, role: "police", station: "खामगाव", pin: "1234" })),
    ])
    .returning({ id: users.id, code: users.code });

  const byCode = new Map(inserted.map((r) => [r.code, r.id]));

  const rows = SEEDS.map((s, i) => ({
    refNo: `${String(i + 1).padStart(3, "0")}/${new Date().getFullYear()}`,
    courtOfficerId: byCode.get(COURT_OFFICERS[s.officer - 1].code) ?? inserted[0].id,
    courtName: s.court,
    caseType: s.caseType,
    crNo: s.crNo,
    ccNo: s.ccNo,
    sections: s.sections,
    complainant: s.complainant,
    accused: s.accused,
    hearingDate: iso(s.date),
    hearingTime: s.time,
    query: s.query,
    witnesses: s.witnesses,
    status: s.status ?? "pending",
    escortOfficer: s.police?.escortOfficer ?? "",
    vehicleNo: s.police?.vehicleNo ?? "",
    departureTime: s.police?.departureTime ?? "",
    policeRemarks: s.police?.policeRemarks ?? "",
    updates: s.updates ?? [],
    createdAt: stamp(-Math.abs(s.date) - 1),
  }));

  await db.insert(requests).values(rows);
}

export async function nextRefNo(): Promise<string> {
  const all = await db.select({ refNo: requests.refNo }).from(requests);
  const year = new Date().getFullYear();
  let max = 0;
  for (const r of all) {
    const [n, y] = r.refNo.split("/");
    if (Number(y) === year) max = Math.max(max, Number(n) || 0);
  }
  return `${String(max + 1).padStart(3, "0")}/${year}`;
}

export async function findUserByCode(code: string) {
  const rows = await db
    .select()
    .from(users)
    .where(eq(users.code, code.trim().toUpperCase()))
    .limit(1);
  return rows[0] ?? null;
}
