CREATE SCHEMA IF NOT EXISTS iot;

CREATE TABLE IF NOT EXISTS iot.spots (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    town TEXT,
    region TEXT,
    lat DOUBLE PRECISION NOT NULL,
    lon DOUBLE PRECISION NOT NULL,
    facing_deg DOUBLE PRECISION NOT NULL,          -- direction the beach faces (towards the sea), degrees from north
    river_station TEXT,                -- Hub'Eau code_entite of the nearest river flow station (optional)
    bathing_site TEXT,                 -- name of the nearest official bathing site (QSB / EEA)
    is_demo INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS iot.conditions_hourly (
    spot_id TEXT NOT NULL,
    time TEXT NOT NULL,                -- UTC, 'YYYY-MM-DDTHH:MM'
    wave_height DOUBLE PRECISION, wave_direction DOUBLE PRECISION, wave_period DOUBLE PRECISION,
    swell_wave_height DOUBLE PRECISION, swell_wave_direction DOUBLE PRECISION, swell_wave_period DOUBLE PRECISION, swell_wave_peak_period DOUBLE PRECISION,
    wind_wave_height DOUBLE PRECISION, sea_surface_temperature DOUBLE PRECISION, sea_level_height_msl DOUBLE PRECISION,
    temperature_2m DOUBLE PRECISION, precipitation DOUBLE PRECISION, wind_speed_10m DOUBLE PRECISION, wind_direction_10m DOUBLE PRECISION, wind_gusts_10m DOUBLE PRECISION,
    fetched_at TEXT NOT NULL,
    PRIMARY KEY (spot_id, time)
);

CREATE TABLE IF NOT EXISTS iot.river_flow (
    station TEXT NOT NULL,
    time TEXT NOT NULL,
    flow_m3s DOUBLE PRECISION,
    PRIMARY KEY (station, time)
);

CREATE TABLE IF NOT EXISTS iot.sensor_readings (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    spot_id TEXT NOT NULL,
    sim_time TEXT NOT NULL,
    created_at TEXT NOT NULL,
    water_temp DOUBLE PRECISION, salinity DOUBLE PRECISION, turbidity DOUBLE PRECISION, rain_mm DOUBLE PRECISION,
    label TEXT, score DOUBLE PRECISION, explanation TEXT,
    true_state TEXT                    -- ground truth from the simulator, used only to evaluate the detector
);
CREATE INDEX IF NOT EXISTS ix_readings_spot ON iot.sensor_readings(spot_id, id);

CREATE TABLE IF NOT EXISTS iot.alerts (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    spot_id TEXT NOT NULL,
    metric TEXT NOT NULL,
    level TEXT NOT NULL,               -- warning | critical
    value DOUBLE PRECISION, threshold DOUBLE PRECISION,
    message TEXT,
    sim_time TEXT,
    opened_at TEXT NOT NULL,
    closed_at TEXT
);
CREATE INDEX IF NOT EXISTS ix_alerts_spot ON iot.alerts(spot_id, id);

CREATE TABLE IF NOT EXISTS iot.error_events (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at TEXT NOT NULL,
    component TEXT NOT NULL,           -- api | db | ingestion.open-meteo | ingestion.hubeau | sensor.buoy.<spot> | buoy.engine | frontend
    severity TEXT NOT NULL,            -- info | warning | error | critical
    message TEXT NOT NULL,
    detail TEXT,                       -- traceback
    context TEXT                       -- JSON
);
CREATE INDEX IF NOT EXISTS ix_errors_time ON iot.error_events(created_at);
