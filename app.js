$(document).ready(function() {
	var printError = function(error, explicit) {
		$('#errors_block').show();
		$('#errors_block .error').remove();
		$('#errors_block').append(`<div class="error">[${explicit ? 'EXPLICIT' : 'INEXPLICIT'}] ${error.name}: ${error.message}</div>`);
	}
	
	// Add button to focus list (useful for mobile devices)
	// https://openlayersbook.github.io/ch09-taking-control-of-controls/example-06.html
	// https://openlayers.org/en/latest/examples/custom-controls.html => I use it
	class FocusList extends ol.control.Control {
		constructor(opt_options) {
			const options = opt_options || {};

			const button = document.createElement('button');
			// <i class="fa-solid fa-circle-down"></i> <i class="fa-solid fa-arrow-turn-down"></i>
			button.innerHTML = '<i class="fa-solid fa-angles-up"></i>';

			const element = document.createElement('div');
			element.className = 'focus-list ol-unselectable ol-control';
			element.title = 'Scroll top of directory';
			element.appendChild(button);

			super({
				element: element,
				target: options.target,
			});
			
			button.addEventListener('click', this.handleFocusList.bind(this), false);
		}

		handleFocusList() {
			var scrollPos =  $("#listInfos").offset().top;
			$(window).scrollTop(scrollPos);
		}
	}
	
	if (tilesOrigin == "local") {
		source = new ol.source.OSM({
				url: 'tiles/{z}/{x}/{y}.png',
				crossOrigin: null // Make local tiles loading work			
		});
	}	
	else if (tilesOrigin == "online") {
		source = new ol.source.OSM({
		});
		
		// For openstreetmaps online tiles loading, set referrer https://wiki.openstreetmap.org/wiki/Referer#OpenLayers
		source.setTileLoadFunction(function tileLoader(tile, src) {
			const client = new XMLHttpRequest();

			client.open("GET", src);
			client.responseType = "arraybuffer";
			client.setRequestHeader("Accept", "image/*");
			client.setRequestHeader("Content-Type", "text/plain");
			client.setRequestHeader("X-Requested-With", "map");

			client.onload = function () {
				const blob = new Blob([this.response], {
					type: "image/png",
				});
				const imageUrl = window.URL.createObjectURL(blob);
				// since we are not calling revokeObjectURL anywhere, 
				// this leads to a memory leak.
				// But it's unlikely that this is critical for you
				tile.getImage().src = imageUrl;
			};

			client.send();
		});
	}

	var newLayer = new ol.layer.Tile({
		source: source,
		zIndex: 10,
	});
	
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
	
	// https://developers.arcgis.com/openlayers/layers/display-a-popup/		
	var pointStyle = new ol.style.Style({
		image: new ol.style.Circle({
			radius: 6,
			fill: new ol.style.Fill({color: [223, 107, 22]}),
			stroke: new ol.style.Stroke({
				color: [223, 107, 22], width: 2
			})
		})
	});
	
	const popup = new Popup();
	map.addOverlay(popup);
	
	var peopleLayer = new ol.layer.Vector({
		style: pointStyle,
		visible: true,
		map: map,
		zIndex: 10,
	});
	
	map.on("click", (event) => {
		const trailheads = map.getFeaturesAtPixel(
			event.pixel,
			{layerFilter: (layer) => layer === peopleLayer,
			hitTolerance: 50
			}
		);
		
		// We center focus => we don't need to focus here
		// map.getView().setCenter(ol.proj.fromLonLat(ol.proj.transform(event.coordinate, 'EPSG:3857', 'EPSG:4326')));
		
		if (trailheads.length > 0) {
			var propertiesTrail = trailheads[0].getProperties();
					
			$(".infoItem").removeClass('selected');
			$('#' + trailheads[0].getId()).addClass('selected');
			
			if (!window.matchMedia("(max-width: 870px)").matches) {
				var scrollPos =  $("#" + trailheads[0].getId()).offset().top;
				$(window).scrollTop(scrollPos);
			}
			
			const name = trailheads[0].get('name');
			const address = trailheads[0].get('address');
			const phone = trailheads[0].get('phone');
			const mail = trailheads[0].get('mail');
			const others = trailheads[0].get('others');
			
			popup.show(trailheads[0].getGeometry().getCoordinates(), `<b>${name}</b></br>${address}</br>${phone}</br>${mail}</br>${others}`);
		}
		else {
			popup.hide();
		}
	});
	
	// As we need one column layout for mobile, we can't use % for map's height, so we use px
	function fixContentHeight() {
		var viewHeight = $(window).height();
		var contentHeight = viewHeight - 130;
		$('#map').height(contentHeight);
		map.updateSize();
	}
	
	if (window.matchMedia("(max-width: 870px)").matches)
		fixContentHeight();
	
	const fileSelector = document.getElementById('importButton');
	fileSelector.addEventListener('change', (event) => {
		var json;
		const fileList = event.target.files;				
		var selectedFile = fileList[0];
		var reader = new FileReader();
		reader.onload = function (event) {
			// Load source from json file loaded locally
			try {
				$('#errors_block').hide();
				$('#errors_block .error').remove();
				$('.infoItem').remove();
				
				json = JSON.parse(reader.result);
				features = json.features;
				
				// Override id
				for (var i = 0; i < features.length; i++) {
					features[i].id = 'feature' + (i + 1);
				}
				
				var vectorSource = new ol.source.Vector({
					features: new ol.format.GeoJSON().readFeatures(json,{
						featureProjection: 'EPSG:3857'
					})
				}); 
				
				peopleLayer.setSource(vectorSource);
				$('.infoItem').remove();
				popup.hide();
				
				// Populate infos panel from json file
				for (let i = 0; i < json.features.length; i++) {
					$('#listInfos').append('<div title="Display person on map" id="' + json.features[i].id + '" class="infoItem">'
					+ json.features[i].properties.name + "<br>" + json.features[i].properties.address + "<br>" + json.features[i].properties.phone
					+ "<br>" + json.features[i].properties.mail + "<br>" + json.features[i].properties.others +
					'</div>');
				}
				
				// or use https://gis.stackexchange.com/questions/345426/simulate-click-to-map-on-specific-coordinates-and-layer-in-openlayers
		
				$(".infoItem").click(function(event) {
					// For phone devices, we get back to the top
					if (window.matchMedia("(max-width: 870px)").matches) {
						//var scrollPos =  $("body").offset().top;
						//$(window).scrollTop(scrollPos);
						//$('html').scrollTop(0);
						//window.scrollTo(0, 0);
						
						top.location.href = '#';
					}
				
					$(".infoItem").removeClass('selected');
					$(this).addClass('selected');
					feature = vectorSource.getFeatureById(this.id);
									
					const name = feature.get('name');
					const address = feature.get('address');
					const phone = feature.get('phone');
					const mail = feature.get('mail');
					const others = feature.get('others');
					popup.show(feature.getGeometry().getCoordinates(), `<b>${name}</b></br>${address}</br>${phone}</br>${mail}</br>${others}`);
					
					// We center focus
					map.getView().setCenter(ol.proj.fromLonLat(ol.proj.transform(feature.getGeometry().getCoordinates(), 'EPSG:3857', 'EPSG:4326')));
				});
			}
			catch (e) {
				if (e instanceof SyntaxError) {
					printError(e, true);
				}
				else {
					printError(e, false);
				}
			}
			
		};
		
		reader.readAsText(selectedFile);
	
	});
		
	
});