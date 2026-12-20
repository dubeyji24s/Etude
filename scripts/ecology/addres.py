import json,sys
p='/home/user/etude-global/scripts/ecology/amazon-research.json'
d=json.load(open(p)); add=json.loads(sys.stdin.read())
d.update(add); json.dump(d,open(p,'w'),ensure_ascii=False,indent=0)
print(len([k for k,v in d.items() if k[0]!='_' and v]),'items with research links')
