# Offline map with OpenLayers and points of interest with tooltip

This repo shows an example of a completely offline Openstreetmaps map with points of interest loaded from a json file.<br />
It's also possible to use online Openstreetmaps tiles by setting `tilesOrigin = "online";` before app.js loading.

Points of interest (POI) are loaded from a json file given by user.<br />
Each POI have these properties : name, address, phone, mail, and others.<br />

# Installation
Download Openstreetmaps tiles, using for instance Maperitive tool.<br />
For this example, I used this command in Maperitive console to download tiles of part of Europe with zoom between 1 and 6 : `generate-tiles bounds=-13.39,34.41,41.06,59.50 minzoom=1 maxzoom=6`<br />
Then move Maperitive tiles folder in your web directory.<br />

Adjust your bounds and zoom in app.js code :<br />
```
const zoneExtent = ol.proj.transformExtent([-13.39,34.41,41.06,59.50], 'EPSG:4326', 'EPSG:3857');

var map = new ol.Map({
	layers: [newLayer],
	controls: ol.control.defaults.defaults({zoom: true}).extend([new FocusList()]),
	target: 'map',
	view: new ol.View({
		extent: ol.extent.buffer(zoneExtent, 100000),
		showFullExtent: true,
		center: ol.proj.transform([13.835, 46.955], 'EPSG:4326', 'EPSG:3857'),
		zoom: 2,
		minZoom: 1,
		maxZoom: 6
	})
});
```

# Usage

Open index.html in your browser and import a POI json file.<br />
POI are then placed in map and you can click on them and on the listing.<br />



