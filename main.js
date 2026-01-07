const API_KEY = "ak_d105665266c3efd124918b75f67fd2e0fd4c444d1c1f913e"
const PAGE_SIZE = 5;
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


