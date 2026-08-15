"""Période de validité de la licence (dates inclusives, format JJ/MM/AA).

À synchroniser avec frontend/src/config/license.js et frontend/electron/main.cjs
"""
from datetime import date

LICENSE_START = date(2026, 6, 1)
LICENSE_END = date(2026, 10, 1)

LICENSE_MESSAGE = (
    "La licence de ce logiciel a expiré ou n'est pas encore active.\n\n"
    f"Période autorisée : du {LICENSE_START.strftime('%d/%m/%Y')} "
    f"au {LICENSE_END.strftime('%d/%m/%Y')}."
)


def is_license_valid() -> bool:
    today = date.today()
    return LICENSE_START <= today <= LICENSE_END


def license_status() -> dict:
    return {
        "valid": is_license_valid(),
        "message": LICENSE_MESSAGE,
        "start": LICENSE_START.isoformat(),
        "end": LICENSE_END.isoformat(),
    }
