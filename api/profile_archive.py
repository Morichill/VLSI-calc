"""Versioned profile archive. NumPy and h5py are needed only for HDF5."""
import argparse
import json
from pathlib import Path
from tempfile import NamedTemporaryFile

FORMAT = 'VLSI.profile-archive/1'
UNITS = {'x_um': 'µm', 'chemical_cm3': 'cm^-3', 'active_cm3': 'cm^-3', 'sigma_S_cm': 'S/cm'}
PROFILE_CHANNELS = ('chemical_cm3', 'active_cm3')


def stage_from_plot(plot, index):
    return dict(index=index, line=plot['line'], firstSi=plot['no'], oxideUm=plot['ox'],
                x_um=plot['x'], elements=[curve['symbol'] for curve in plot['curves']],
                chemical_cm3=[curve['y'] for curve in plot['curves']],
                active_cm3=[curve['active'] for curve in plot['curves']],
                **({'sigma_S_cm': plot['electric']['sigma']} if plot.get('electric') else {}))


def archive_from_run(run):
    return dict(format=FORMAT, units=UNITS, environment=run['environment'],
                stages=[stage_from_plot(plot, i) for i, plot in enumerate(run['result']['plots'])])


def checked_stages(archive):
    import numpy as np

    def need(ok, field):
        if not ok:
            raise ValueError(field)

    need(isinstance(archive, dict) and archive.get('format') == FORMAT, 'format')
    need(isinstance(archive.get('units'), dict), 'units')
    for key, unit in UNITS.items():
        need(archive['units'].get(key) == unit, 'units.' + key)
    need(isinstance(archive.get('environment'), dict), 'environment')
    need(isinstance(archive.get('stages'), list), 'stages')
    seen = set()
    for pos, stage in enumerate(archive['stages']):
        prefix = f'stages[{pos}]'
        need(isinstance(stage, dict), prefix)
        index = stage.get('index')
        need(type(index) is int and index >= 0 and index not in seen, prefix + '.index')
        seen.add(index)
        elements = stage.get('elements')
        need(isinstance(elements, list) and elements and all(isinstance(s, str) and s for s in elements),
             prefix + '.elements')
        need(type(stage.get('line')) is int and stage['line'] >= 1, prefix + '.line')

        def numeric(key, shape):
            value = stage.get(key)
            field = prefix + '.' + key
            try:
                array = np.asarray(value)
                need(array.dtype.kind in 'fiu' and np.all(np.isfinite(array)), field)
                need(shape is None or array.shape == shape, field)
            except (TypeError, ValueError, OverflowError) as error:
                raise ValueError(field) from error
            return array.astype(np.float64, copy=False)

        x = numeric('x_um', None)
        need(x.ndim == 1 and x.size > 0, prefix + '.x_um')
        no = stage.get('firstSi')
        need(type(no) is int and 0 <= no < x.size, prefix + '.firstSi')
        need(numeric('oxideUm', ()).item() >= 0, prefix + '.oxideUm')
        data = {'x_um': x}
        for key in PROFILE_CHANNELS:
            data[key] = numeric(key, (len(elements), x.size))
        if 'sigma_S_cm' in stage:
            data['sigma_S_cm'] = numeric('sigma_S_cm', (x.size-no,))
        yield stage, data


def write_hdf(archive, path):
    path = Path(path)
    with NamedTemporaryFile(prefix=path.name+'.', dir=path.parent, delete=False) as handle:
        temporary = Path(handle.name)
    try:
        _write_archive(archive, temporary)
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


def _write_archive(archive, path):
    import h5py
    stages = checked_stages(archive)
    with h5py.File(path, 'w') as h:
        h.attrs['format'] = FORMAT
        index = []
        for stage, data in stages:
            group = h.create_group(str(stage['index']))
            group.attrs['elements'] = stage['elements']
            group.attrs['first_si'] = stage['firstSi']
            group.attrs['line'] = stage['line']
            group.attrs['oxide_um'] = stage['oxideUm']
            width = min(data['x_um'].size, 128)
            axis = group.create_dataset('x_um', data=data['x_um'], chunks=(width,))
            axis.attrs['unit'] = UNITS['x_um']
            axis.make_scale('depth')
            for name, array in data.items():
                if name == 'x_um':
                    continue
                size = min(array.shape[-1], width)
                chunks = (1, size) if array.ndim == 2 else (size,)
                dataset = group.create_dataset(name, data=array, chunks=chunks)
                dataset.attrs['unit'] = UNITS[name]
                depth = array.ndim - 1
                dataset.dims[depth].label = 'depth'
                scale = axis
                if name == 'sigma_S_cm':
                    scale = group.create_dataset('x_si_um', data=data['x_um'][stage['firstSi']:], chunks=(size,))
                    scale.attrs['unit'] = UNITS['x_um']
                    scale.make_scale('silicon depth')
                dataset.dims[depth].attach_scale(scale)
                if depth:
                    dataset.dims[0].label = 'species'
            x = data['x_um']
            index.append(dict(stage=stage['index'], line=stage['line'], nodes=x.size,
                              minUm=float(x.min()), maxUm=float(x.max()), elements=stage['elements'],
                              channels=list(data)))
        h.attrs['profile_index'] = json.dumps(index, ensure_ascii=False)
        h.attrs['environment'] = json.dumps(archive['environment'], allow_nan=False)


def profile_index(path):
    import h5py
    with h5py.File(path, 'r') as h:
        if h.attrs.get('format') != FORMAT:
            raise ValueError('format')
        return json.loads(h.attrs['profile_index'])


def read_profile(path, stage, channel='chemical_cm3', *, nodes=slice(None), species=None):
    """Read only one stage, one channel and the requested hyperslab."""
    import h5py
    if type(stage) is not int or stage < 0:
        raise ValueError('stage')
    if channel not in (*PROFILE_CHANNELS, 'sigma_S_cm'):
        raise ValueError('channel')
    if not isinstance(nodes, slice) or nodes.step not in (None, 1):
        raise ValueError('nodes')
    with h5py.File(path, 'r') as h:
        if h.attrs.get('format') != FORMAT:
            raise ValueError('format')
        group = h[str(stage)]
        dataset = group[channel]
        if species is not None and (dataset.ndim != 2 or type(species) is not int or
                                    not 0 <= species < dataset.shape[0]):
            raise ValueError('species')
        selection = nodes if dataset.ndim == 1 else (slice(None) if species is None else species, nodes)
        axis = 'x_si_um' if channel == 'sigma_S_cm' else 'x_um'
        return group[axis][nodes], dataset[selection]


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, help='profile-archive.json exported by Studio')
    parser.add_argument('output', type=Path, help='HDF5 output')
    opts = parser.parse_args()
    write_hdf(json.loads(opts.source.read_text(encoding='utf-8-sig')), opts.output)
