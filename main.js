const API_KEY = "ak_1770c1e86d3f835383b58b7098cbcd76386ed596a34b3061"
const PAGE_SIZE = 20;
const MAX_RETRY_COUNT = 5;

async function fetchPatientsData(url,retries = MAX_RETRY_COUNT){
    try{
        const res= await fetch(url,{
            headers:{"x-api-key":API_KEY}
        });
        if(res.status in [429,500,503]){
            if(retries>0){
                await new Promise(r=>setTimeout(r,1000));
                return fetchPatientsData(url,retries-1);
            }
            throw new Error("API failure");
        }
        return await res.json();
    }
    catch(err){
        if(retries>0) return fetchPatientsData(url,retries-1);
        throw err;
    }
}

function ageRiskScore(age){
    if(isNaN(age)) return 0;
    if(age>65) return 2;
    if(age>=40) return 1;
    return 0;
}

function temperatureRiskScore(temp){
    if(isNaN(temp)) return 0;
    if(temp >= 101) return 2;
    if(temp >= 99.6) return 1;
    return 0;
}

function parseBP(bp){
    if(!bp || typeof bp!=="string") return [NaN,NaN];
    const parts = bp.split("/");
    if(parts.length!=2) return [NaN,NaN];
    return [parts[0],parts[1]];
}

function bloodPressureRiskScore(s,d){
    if(isNaN(s) || isNaN(d)) return 0;
    if(s<120 && d<80) return 0;
    if(s>=120 && s<130 && d<80) return 1;
    if((s>=130 && s<140) || (d>=80 && d<90)) return 2;
    if(s>=140 || d>=90) return 3;
    return 0;
}

async function processPatientsData(){
    let patients=[];
    const requests=[];
    for(let i=1;i<=3;i++){
        requests.push(fetchPatientsData(`https://assessment.ksensetech.com/api/patients?page=${i}&limit=${PAGE_SIZE}`));
    }

    const pages = await Promise.all(requests);
    pages.forEach((p)=>{
        if(p.data){
            patients=patients.concat(p.data);
        }
    });

    const highRiskPatientIDs = [];
    const feverPatientIDs = [];
    const IDsWithDataIssues = [];

    patients.forEach(p=>{
        const [s,d]=parseBP(p.blood_pressure);
        const totalRiskScore = bloodPressureRiskScore(s,d)+temperatureRiskScore(p.temperature)+ageRiskScore(p.age);
        if(totalRiskScore>=4) highRiskPatientIDs.push(p.patient_id);
        if((!isNaN(p.temperature)) && p.temperature >= 99.6) feverPatientIDs.push(p.patient_id);
        if(isNaN(s) || isNaN(d) || isNaN(p.age) || isNaN(p.temperature)) IDsWithDataIssues.push(p.patient_id);
    });

    return {
        high_risk_patients: highRiskPatientIDs,
        fever_patients: feverPatientIDs,
        data_quality_issues: IDsWithDataIssues
    };
}

async function submitResults(results){
    const res = await fetch(`https://assessment.ksensetech.com/api/submit-assessment`,{
        method:'POST',
        headers:{
            'x-api-key':API_KEY,
            'Content-Type': 'application/json'
        },
        body:JSON.stringify(results)
    });
    return await res.json();
}

(async () => {
    const results = await processPatientsData();
    const data = await submitResults(results);
    console.log("Assessment Results:", data);
})();