async function testOffer() {
    try {
        const getRes = await fetch('http://localhost:5000/api/rides');
        const getData = await getRes.json();
        console.log('GET /api/rides status:', getRes.status, getData);

        console.log('Testing POST /api/rides (expecting 401/403)...');
        const postRes = await fetch('http://localhost:5000/api/rides', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
        });
        console.log('POST Status:', postRes.status);
        const postData = await postRes.json();
        console.log('POST Data:', postData);
        
        if (postRes.status === 500) {
            console.error('CRITICAL: Server returned 500!');
        }
    } catch (err) {
        console.error('Test failed:', err.message);
    }
}

testOffer();
