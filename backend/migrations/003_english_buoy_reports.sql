-- Translate existing simulator reports without changing readings, scores or timestamps.
CREATE FUNCTION pg_temp.english_buoy_diagnosis(report text) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE
        WHEN report ~ '^Capteur muet : pas de valeur pour (.+)\.$' THEN
            regexp_replace(report, '^Capteur muet : pas de valeur pour (.+)\.$', 'Sensor not responding: no reading for \1.')
        WHEN report ~ '^Valeur impossible \((.+) = (.+)\) : défaut capteur probable, pas d''alerte publique\.$' THEN
            regexp_replace(report, '^Valeur impossible \((.+) = (.+)\) : défaut capteur probable, pas d''alerte publique\.$', 'Reading outside the sensor range (\1 = \2). Likely sensor fault; no public alert.')
        WHEN report ~ '^(.+) mesures identiques d''affilée : capteur figé probable\.$' THEN
            regexp_replace(report, '^(.+) mesures identiques d''affilée : capteur figé probable\.$', '\1 identical readings in a row. The sensor may be stuck.')
        WHEN report ~ '^Turbidité (.+) NTU \(z = (.+)\) et salinité en baisse \(z = (.+)\) : signature d''un panache d''eau douce \(pluie / rivière\)\.$' THEN
            regexp_replace(report, '^Turbidité (.+) NTU \(z = (.+)\) et salinité en baisse \(z = (.+)\) : signature d''un panache d''eau douce \(pluie / rivière\)\.$', 'Turbidity reached \1 NTU (z = \2) while salinity fell (z = \3). This pattern suggests a freshwater plume from rain or river runoff.')
        WHEN report ~ '^Turbidité anormale (.+) NTU \(z = (.+)\) sans baisse de salinité : remise en suspension possible \(houle\) ou rejet local\.$' THEN
            regexp_replace(report, '^Turbidité anormale (.+) NTU \(z = (.+)\) sans baisse de salinité : remise en suspension possible \(houle\) ou rejet local\.$', 'Unusually high turbidity (\1 NTU, z = \2) without a drop in salinity. Swell may have stirred up sediment, or there may be a local discharge.')
        WHEN report ~ '^Seuil dépassé \(turbidité (.+) NTU, salinité (.+) PSU\) : épisode en cours\.$' THEN
            regexp_replace(report, '^Seuil dépassé \(turbidité (.+) NTU, salinité (.+) PSU\) : épisode en cours\.$', 'Readings remain outside the threshold: turbidity \1 NTU, salinity \2 PSU.')
        WHEN report ~ '^Mesures dans la plage habituelle\.$' THEN
            regexp_replace(report, '^Mesures dans la plage habituelle\.$', 'Readings are within the usual range.')
        ELSE report END;
$$;

UPDATE iot.sensor_readings SET explanation = pg_temp.english_buoy_diagnosis(explanation)
WHERE explanation IS DISTINCT FROM pg_temp.english_buoy_diagnosis(explanation);

UPDATE iot.error_events SET message = pg_temp.english_buoy_diagnosis(message)
WHERE component LIKE 'sensor.buoy.%' AND message IS DISTINCT FROM pg_temp.english_buoy_diagnosis(message);

UPDATE iot.alerts SET message = initcap(metric) || ' ' ||
    CASE WHEN message LIKE '% : passage au niveau critique.' THEN
        regexp_replace(message, '^[^ ]+ (.+) à (.+) : passage au niveau critique\.$', '\1 at \2: alert escalated to critical.')
    ELSE
        regexp_replace(message, '^[^ ]+ (.+) à (.+) : seuil (critique|de vigilance) \((.+)\) dépassé\.$',
                       '\1 at \2: ' || level || ' threshold crossed (\4).')
    END
WHERE metric IN ('salinity', 'turbidity')
  AND message ~ '^(Salinité|Turbidité) .+ à .+ : (passage au niveau critique\.|seuil (critique|de vigilance) \(.+\) dépassé\.)$';

DROP FUNCTION pg_temp.english_buoy_diagnosis(text);
