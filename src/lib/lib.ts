export async function getItemDetails(id:string | number){
    const data = await fetch(`http://127.0.0.1:8000/item/${id}`)
    const response = await data.json();
    return response;
}