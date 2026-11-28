//! Bulk stock-level read (TASK-AUD-062/E1-perf): one round-trip for the
//! export screen instead of N `stock_get` calls.

use std::collections::HashMap;
use std::sync::{Arc, Mutex};

use baraka_application::ports::{
    ProductRepository, SessionContext, SessionToken, StockRepository, WarehouseRepository,
};
use baraka_application::use_cases::inventory::GetStockLevelsUseCase;
use baraka_domain::catalog::{Barcode, Product, ProductId, ProductUnit, Sku, UnitId};
use baraka_domain::inventory::{Warehouse, WarehouseCode, WarehouseId};
use baraka_domain::primitives::{FactorMicro, Money};
use baraka_domain::role::Role;
use baraka_infrastructure::adapters::{
    SqliteCatalogRepository, SqliteStockRepository, SqliteWarehouseRepository,
};
use baraka_infrastructure::persistence::connection::open_connection;
use baraka_infrastructure::persistence::migration::run_migrations;
use uuid::Uuid;

const TEST_TERMINAL: &str = "TEST-TERMINAL-BULK";

struct Harness {
    _dir: tempfile::TempDir,
    catalog: SqliteCatalogRepository,
    stock: SqliteStockRepository,
    warehouses: SqliteWarehouseRepository,
}

fn setup() -> Harness {
    let dir = tempfile::tempdir().expect("tempdir");
    let mut conn = open_connection(&dir.path().join("bulk.db")).expect("open");
    run_migrations(&mut conn).expect("migrate");
    let shared = Arc::new(Mutex::new(conn));
    Harness {
        _dir: dir,
        catalog: SqliteCatalogRepository::new(Arc::clone(&shared)),
        stock: SqliteStockRepository::new(Arc::clone(&shared)),
        warehouses: SqliteWarehouseRepository::new(Arc::clone(&shared)),
    }
}

fn session() -> SessionContext {
    SessionContext {
        token: SessionToken::new_random(),
        user_id: baraka_domain::user::UserId::from(Uuid::new_v4()),
        role: Role::Vendeur,
        expires_at: chrono::Utc::now() + chrono::TimeDelta::hours(1),
    }
}

fn seed_warehouse(harness: &Harness, code: &str) -> WarehouseId {
    let warehouse = Warehouse {
        id: WarehouseId::new(),
        code: WarehouseCode::new(code).expect("code"),
        name: code.to_string(),
        is_active: true,
    };
    harness
        .warehouses
        .create_warehouse(&warehouse, TEST_TERMINAL)
        .expect("warehouse");
    warehouse.id
}

fn seed_product(harness: &Harness, sku: &str, price: i64) -> ProductId {
    let id = ProductId::new();
    let unit_id = UnitId::new();
    harness
        .catalog
        .create_product(
            &Product {
                id,
                sku: Sku::new(sku).expect("sku"),
                barcode: None,
                name_ar: "منتج".to_string(),
                name_fr: format!("Produit {sku}"),
                category_id: None,
                is_kit: false,
                is_active: true,
            },
            &[ProductUnit {
                id: unit_id,
                product_id: id,
                unit_name_ar: "قطعة".to_string(),
                unit_name_fr: "Pièce".to_string(),
                factor_micro: FactorMicro::from_micros(10_000),
                barcode: Some(Barcode::new(&format!("611125{sku}")).expect("barcode")),
                sale_price: Money::from_centimes(price),
                purchase_price: Money::from_centimes(price - 2_000),
                wholesale_price: None,
                super_gros_price: None,
                is_base_unit: true,
                is_default_selling: true,
            }],
            TEST_TERMINAL,
        )
        .expect("product");
    id
}

#[test]
fn bulk_read_returns_stocked_levels_and_zero_fills_missing() {
    let harness = setup();
    let depot = seed_warehouse(&harness, "BULK");
    let p1 = seed_product(&harness, "B1", 10_000);
    let p2 = seed_product(&harness, "B2", 20_000);
    let ghost = ProductId::new();
    harness
        .stock
        .upsert_stock_level_with_delta(p1, depot, 50_000)
        .expect("stock");
    harness
        .stock
        .upsert_stock_level_with_delta(p2, depot, 0)
        .expect("stock");

    let levels = GetStockLevelsUseCase::new(&harness.stock)
        .execute(&session(), vec![p1, p2, ghost], depot)
        .expect("bulk");
    let map: HashMap<String, i64> = levels
        .into_iter()
        .map(|(id, qty)| (id.to_string(), qty))
        .collect();
    assert_eq!(map.len(), 3);
    assert_eq!(map[&p1.to_string()], 50_000);
    assert_eq!(map[&p2.to_string()], 0);
    assert_eq!(map[&ghost.to_string()], 0);
}

#[test]
fn bulk_read_empty_input_returns_empty() {
    let harness = setup();
    let depot = seed_warehouse(&harness, "BULK");
    let levels = GetStockLevelsUseCase::new(&harness.stock)
        .execute(&session(), vec![], depot)
        .expect("bulk");
    assert!(levels.is_empty());
}

#[test]
fn bulk_read_over_cap_is_rejected() {
    let harness = setup();
    let depot = seed_warehouse(&harness, "BULK");
    let ids: Vec<ProductId> = (0..2_001).map(|_| ProductId::new()).collect();
    let result = GetStockLevelsUseCase::new(&harness.stock).execute(&session(), ids, depot);
    assert!(result.is_err());
}
