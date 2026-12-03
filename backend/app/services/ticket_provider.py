from abc import ABC, abstractmethod
from dataclasses import dataclass


@dataclass
class TicketSearchQuery:
    transport_type: str  # flight | train | bus
    source: str
    destination: str
    travel_date: str
    passengers: int


class AuthorizedTicketProvider(ABC):
    """Provider contract for future authorized GDS / IRCTC / RedBus partner APIs."""

    @abstractmethod
    def search_availability(self, query: TicketSearchQuery) -> list[dict]:
        raise NotImplementedError


class AgencyAssistedTicketProvider(AuthorizedTicketProvider):
    """Default Phase-1 agency-assisted fulfillment workflow."""

    def search_availability(self, query: TicketSearchQuery) -> list[dict]:
        return [
            {
                "mode": "agency_assisted",
                "transport_type": query.transport_type,
                "route": f"{query.source} -> {query.destination}",
                "travel_date": query.travel_date,
                "note": "Availability and exact authorized fare are confirmed by One Piece Agency prior to payment.",
            }
        ]
