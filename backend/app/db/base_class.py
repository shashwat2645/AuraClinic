import re
from typing import Any
from sqlalchemy.orm import DeclarativeBase, declared_attr


class Base(DeclarativeBase):
    id: Any
    __name__: str

    # Automatically generate __tablename__ based on class name (e.g. DoctorLeave -> doctor_leaves or doctor_leave)
    @declared_attr.directive
    def __tablename__(cls) -> str:
        # Convert CamelCase to snake_case and add 's' at the end for pluralized naming standard
        name_snake = re.sub(r'(?<!^)(?=[A-Z])', '_', cls.__name__).lower()
        if name_snake.endswith("y"):
            return name_snake[:-1] + "ies"
        elif name_snake.endswith("s"):
            return name_snake
        return name_snake + "s"
