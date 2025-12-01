from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

app.add_middleware(
    CORS_ORIGINS:=CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get('/')
def root():
    return {"hello": "server"}

@app.get('/names')
def names():
    return {"name": "aditya", "age": "5"}

items_store = ["apple"]

@app.post('/items')
def add_item(item: str):
    items_store.append(item)
    return items_store

@app.get('/item/{item_id}') 
def item_index(item_id:int):
    return {"item": items_store[item_id]}
