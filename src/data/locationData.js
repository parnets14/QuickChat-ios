// Location data using country-state-city library
import { Country, State, City } from 'country-state-city';

// Get all countries with flag emojis
export const countries = Country.getAllCountries().map(country => ({
  value: country.isoCode,
  label: `${country.flag} ${country.name}`,
  name: country.name,
  isoCode: country.isoCode,
}));

// Helper functions
export const getStatesForCountry = countryCode => {
  console.log('Getting states for country:', countryCode);
  const states = State.getStatesOfCountry(countryCode).map(state => ({
    value: state.isoCode,
    label: state.name,
    name: state.name,
    isoCode: state.isoCode,
    countryCode: state.countryCode,
  }));
  console.log('Found states:', states.length);
  return states;
};

export const getCitiesForState = (countryCode, stateCode) => {
  console.log('Getting cities for:', countryCode, stateCode);
  const cities = City.getCitiesOfState(countryCode, stateCode).map((city, index) => ({
    value: `${city.name.toLowerCase().replace(/\s+/g, '-')}-${index}`,
    label: city.name,
    name: city.name,
    stateCode: city.stateCode,
    countryCode: city.countryCode,
  }));
  console.log('Found cities:', cities.length);
  return cities;
};

export const getCountryByCode = code => {
  const country = Country.getCountryByCode(code);
  if (!country) return null;
  return {
    value: country.isoCode,
    label: `${country.flag} ${country.name}`,
    name: country.name,
    isoCode: country.isoCode,
  };
};

export const getStateByCode = (countryCode, stateCode) => {
  const states = State.getStatesOfCountry(countryCode);
  const state = states.find(s => s.isoCode === stateCode);
  if (!state) return null;
  return {
    value: state.isoCode,
    label: state.name,
    name: state.name,
    isoCode: state.isoCode,
    countryCode: state.countryCode,
  };
};

export const getCityByCode = (countryCode, stateCode, cityValue) => {
  const cities = City.getCitiesOfState(countryCode, stateCode);
  // Extract the city name from the value (remove the index suffix)
  const cityName = cityValue ? cityValue.replace(/-\d+$/, '').replace(/-/g, ' ') : '';
  const city = cities.find(c => c.name.toLowerCase() === cityName.toLowerCase());
  if (!city) return null;
  return {
    value: cityValue,
    label: city.name,
    name: city.name,
  };
};
