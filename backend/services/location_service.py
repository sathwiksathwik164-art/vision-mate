"""
Location & Reverse Geocoding Service for VisionMate AI (Python)
Uses Nominatim OpenStreetMap for reverse geocoding coordinates.
"""

from typing import Optional, Dict, Any
import httpx


class LocationService:
    @staticmethod
    async def get_reverse_geocode(lat: float, lon: float) -> Optional[str]:
        """
        Converts latitude/longitude coordinates to a human-readable address.
        """
        url = f"https://nominatim.openstreetmap.org/reverse?lat={lat}&lon={lon}&format=json"
        headers = {
            "User-Agent": "VisionMateAI-Backend/1.0",
            "Accept-Language": "en-US,en;q=0.9",
        }

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(url, headers=headers)
                if resp.status_code != 200:
                    return None

                data = resp.json()
                if not data or "address" not in data:
                    return data.get("display_name")

                addr = data["address"]
                parts = []

                road = addr.get("road") or addr.get("suburb") or addr.get("neighbourhood") or addr.get("residential")
                city = addr.get("city") or addr.get("town") or addr.get("village") or addr.get("county") or addr.get("district")
                state = addr.get("state")
                country = addr.get("country")

                if road:
                    parts.append(road)
                if city:
                    parts.append(city)
                if state:
                    parts.append(state)
                if country:
                    parts.append(country)

                return ", ".join(parts) if parts else data.get("display_name")
        except Exception:
            return None


location_service = LocationService()
