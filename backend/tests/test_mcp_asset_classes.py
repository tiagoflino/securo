import uuid
from decimal import Decimal

import pytest
import pytest_asyncio
from sqlalchemy.ext.asyncio import AsyncSession

import mcp_server.tools  # noqa: F401
from app.models.asset import Asset
from app.services import asset_class_service
from app.schemas.asset_class import AssetClassCreate
from mcp_server.auth import CallContext
from mcp_server.registry import REGISTRY
from mcp_server.tool_modules import TOOL_MODULES


@pytest_asyncio.fixture
async def ctx(test_user) -> CallContext:
    return CallContext(user_id=test_user.id, conversation_id=uuid.uuid4())


async def test_registry_exposes_read_only_asset_classes():
    spec = REGISTRY["list_asset_classes"]
    assert not spec.is_proposal
    assert spec.tags == ["read", "assets"]
    assert TOOL_MODULES["list_asset_classes"].value == "assets"
    assert spec.parameters["properties"] == {}


@pytest.mark.asyncio
async def test_list_asset_classes_returns_allocation_and_unclassified(
    session: AsyncSession, ctx: CallContext, test_user, test_workspace
):
    equities = await asset_class_service.create_class(
        session,
        test_workspace.id,
        test_user.id,
        AssetClassCreate(name="Equities", target_percentage=Decimal("70")),
    )
    for name, amount, class_id in (
        ("Stock", "700", equities.id),
        ("Unclassified", "300", None),
    ):
        session.add(
            Asset(
                id=uuid.uuid4(),
                user_id=test_user.id,
                workspace_id=test_workspace.id,
                name=name,
                type="investment",
                currency="BRL",
                valuation_method="manual",
                purchase_price=Decimal(amount),
                asset_class_id=class_id,
                asset_class_source="manual" if class_id else None,
            )
        )
    await session.commit()

    result = await REGISTRY["list_asset_classes"].handler(session=session, ctx=ctx)

    assert result["total_value_primary"] == pytest.approx(1000.0)
    assert result["unclassified_value_primary"] == pytest.approx(300.0)
    assert result["unclassified_percentage"] == pytest.approx(30.0)
    assert result["classes"] == [
        {
            "id": str(equities.id),
            "user_id": str(test_user.id),
            "name": "Equities",
            "icon": "layers",
            "color": "#0EA5E9",
            "target_percentage": "70.00",
            "position": 0,
            "source": "manual",
            "asset_count": 1,
            "current_value_primary": pytest.approx(700.0),
            "actual_percentage": pytest.approx(70.0),
        }
    ]
