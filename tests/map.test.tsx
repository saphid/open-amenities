// @vitest-environment jsdom
import { fireEvent,render } from '@testing-library/react';
import { afterEach,expect,it,vi } from 'vitest';
import L from 'leaflet';
import AmenitiesMap from '../src/components/Map';
import { normalize } from '../server/normalize';

afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});

it('reuses markers, updates selection and callbacks, and cleans up rebuilt layers',()=>{
  const disconnect=vi.fn();
  vi.stubGlobal('ResizeObserver',class {observe(){} disconnect=disconnect;});
  const remove=vi.spyOn(L.Map.prototype,'remove');
  const places=[1,2].map(id=>normalize({type:'node',id,lat:0,lon:0,tags:{amenity:'toilets',name:'Place '+id}})[0]);
  const props={places,center:{lat:0,lon:0},onSelect:vi.fn(),onSearch:vi.fn(),tileUrl:'data:,a',attribution:'Test'};
  const {container,rerender,unmount}=render(<AmenitiesMap {...props} selected={places[0].id}/>);
  const markers=()=>Array.from(container.querySelectorAll('.amenity-pin'));
  const selected=()=>markers().filter(m=>m.querySelector('.pin.selected'));
  const [first,second]=markers();
  expect(selected()).toEqual([first]);
  const onSelect=vi.fn();
  rerender(<AmenitiesMap {...props} selected={places[1].id} onSelect={onSelect}/>);
  expect(markers()[0]).toBe(first);
  expect(markers()[1]).toBe(second);
  expect(selected()).toEqual([second]);
  fireEvent.click(second);
  expect(onSelect).toHaveBeenCalledWith(places[1]);
  expect(props.onSelect).not.toHaveBeenCalled();
  rerender(<AmenitiesMap {...props} selected={null}/>);
  expect(selected()).toHaveLength(0);
  const reduced={...props,places:places.slice(1),selected:places[1].id};
  rerender(<AmenitiesMap {...reduced}/>);
  expect(markers()).toHaveLength(1);
  expect(selected()).toHaveLength(1);
  expect(second.isConnected).toBe(false);
  rerender(<AmenitiesMap {...reduced} tileUrl="data:,b"/>);
  expect(selected()).toHaveLength(1);
  unmount();
  expect(remove).toHaveBeenCalledTimes(2);
  expect(disconnect).toHaveBeenCalledTimes(2);
});
