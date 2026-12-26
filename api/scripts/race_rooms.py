import asyncio
import httpx

API_URL = "http://127.0.0.1:8000/api/events"

PAYLOAD = {
    "title": "Гонка за аудиторию",
    "description": "Одновременное бронирование одной аудитории на одно время",
    "club_id": 1,
    "room_id": 3,
    "starts_at": "2026-11-28T15:00:00+07:00",
    "ends_at": "2026-11-28T17:00:00+07:00",
    "capacity": 15,
}


async def send_request(client: httpx.AsyncClient, idx: int) -> None:
    response = await client.post(API_URL, json=PAYLOAD)
    print(f"Запрос #{idx}: статус {response.status_code} -> {response.json()}")


async def main() -> None:
    async with httpx.AsyncClient(timeout=10.0) as client:
        tasks = [send_request(client, i) for i in range(1, 4)]
        await asyncio.gather(*tasks)


if __name__ == "__main__":
    asyncio.run(main())
